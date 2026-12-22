import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import type { Browser, BrowserContext, Page } from "playwright";
import { z } from "zod";

import { chromiumPath } from "../env.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const EXTENSION_BUILD = path.join(ROOT, "apps/extension/.output/chrome-mv3-dev");

const VIEWPORT = { height: 900, width: 1280 };

/** Where a flow runs: the site, or the site with the extension loaded beside it. */
export type SurfaceName = "extension" | "web";

interface Cookie {
  readonly domain: string;
  readonly name: string;
  readonly path: string;
  readonly value: string;
}

interface OpenOptions {
  readonly clientIp: string;
  readonly cookies: readonly Cookie[];
}

interface Surface {
  readonly close: () => Promise<void>;
  readonly page: Page;
}

const launchChromium = async <T>(launch: (executablePath: string | undefined) => Promise<T>) => {
  try {
    return await launch(chromiumPath());
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);

    throw new Error(
      `could not launch Chromium (${reason}). Run \`pnpm exec playwright install chromium\`, ` +
        "or point PROVE_CHROMIUM at a Chromium binary.",
      { cause: error },
    );
  }
};

const contextOptions = (clientIp: string) => ({
  reducedMotion: "reduce" as const,
  extraHTTPHeaders: { "x-forwarded-for": clientIp },
  viewport: VIEWPORT,
});

const openPage = async (context: BrowserContext, cookies: readonly Cookie[]) => {
  await context.addCookies([...cookies]);

  return await context.newPage();
};

const openWeb = async (browser: Browser, { clientIp, cookies }: OpenOptions) => {
  const context = await browser.newContext(contextOptions(clientIp));

  return {
    close: async () => {
      await context.close();
    },
    page: await openPage(context, cookies),
  } satisfies Surface;
};

const buildExtension = () => {
  try {
    execFileSync("pnpm", ["--silent", "-F", "@repo/extension", "build", "--mode", "development"], {
      cwd: ROOT,
      encoding: "utf-8",
      stdio: "pipe",
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);

    throw new Error(`the extension's development build failed: ${reason}`, { cause: error });
  }
};

const manifestSchema = z.looseObject({ host_permissions: z.array(z.string()) });

const copyWithEverySite = async (dir: string) => {
  await cp(EXTENSION_BUILD, dir, { recursive: true });

  const file = path.join(dir, "manifest.json");
  const manifest = manifestSchema.parse(JSON.parse(await readFile(file, "utf-8")));

  await writeFile(file, JSON.stringify({ ...manifest, host_permissions: ["<all_urls>"] }));
};

const openExtension = async ({ clientIp, cookies }: OpenOptions) => {
  const dir = await mkdtemp(path.join(tmpdir(), "prove-extension-"));

  const forget = async () => {
    await rm(dir, { force: true, recursive: true });
  };

  let context: BrowserContext | null = null;

  const close = async () => {
    try {
      await context?.close();
    } finally {
      await forget();
    }
  };

  try {
    await copyWithEverySite(dir);

    context = await launchChromium(
      async (executablePath) =>
        await chromium.launchPersistentContext("", {
          ...contextOptions(clientIp),
          args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
          ...(executablePath === undefined ? { channel: "chromium" } : { executablePath }),
        }),
    );

    return { close, page: await openPage(context, cookies) } satisfies Surface;
  } catch (error) {
    await close();

    throw error;
  }
};

/** Opens flows' surfaces for one run: one Chromium for the web flows, the extension built once. */
export const surfaces = () => {
  let browser: Browser | null = null;
  let extensionBuilt = false;

  const sharedBrowser = async () => {
    browser ??= await launchChromium(
      async (executablePath) =>
        await chromium.launch(executablePath === undefined ? {} : { executablePath }),
    );

    return browser;
  };

  const open = async (surface: SurfaceName, options: OpenOptions) => {
    if (surface === "web") {
      return await openWeb(await sharedBrowser(), options);
    }

    if (!extensionBuilt) {
      buildExtension();
      extensionBuilt = true;
    }

    return await openExtension(options);
  };

  const close = async () => {
    await browser?.close();
  };

  return { close, open };
};
