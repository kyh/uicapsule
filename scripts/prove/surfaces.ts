import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import type { BrowserContext, Page } from "playwright";

import { chromiumPath } from "../env.ts";

const EXTENSION_DIR = path.resolve(
  import.meta.dirname,
  "../../apps/extension/.output/chrome-mv3-dev",
);

const VIEWPORT = { height: 900, width: 1280 };

/** Where a flow runs: the site alone, or the site with the extension loaded beside it. */
export type SurfaceName = "web" | "extension";

interface Surface {
  readonly page: Page;
  readonly openOverlay: () => Promise<void>;
  readonly close: () => Promise<void>;
}

const launched = async <T>(launcher: (path: { executablePath?: string }) => Promise<T>) => {
  const executablePath = chromiumPath();

  try {
    return await launcher(executablePath === undefined ? {} : { executablePath });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);

    throw new Error(
      `could not launch Chromium (${reason}). Run \`pnpm exec playwright install chromium\`, ` +
        "or point PROVE_CHROMIUM at a Chromium binary.",
      { cause: error },
    );
  }
};

// WARNING: only auth calls carry the address: a header on every request makes the sandboxed preview's scripts preflight, and fail.
const addressAuthCalls = async (context: BrowserContext, clientIp: string) => {
  await context.route("**/api/auth/**", async (route) => {
    await route.continue({
      headers: { ...route.request().headers(), "x-forwarded-for": clientIp },
    });
  });
};

const noOverlay = async () => {
  await Promise.reject(new Error("only an extension flow can open the capture bar"));
};

const buildExtension = () => {
  execFileSync("pnpm", ["-F", "@repo/extension", "build", "--mode", "development"], {
    stdio: "pipe",
  });
};

const toggleOverlay = async (context: BrowserContext, page: Page) => {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));

  await page.bringToFront();

  await worker.evaluate(`(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });

    await chrome.scripting.executeScript({ files: ["/overlay.js"], target: { tabId: tab.id } });
    await chrome.tabs.sendMessage(tab.id, { type: "overlay:toggle" });
  })()`);
};

const openExtension = async (clientIp: string) => {
  const profile = await mkdtemp(path.join(tmpdir(), "uicapsule-prove-"));

  const context = await launched(
    async (binary) =>
      await chromium.launchPersistentContext(profile, {
        viewport: VIEWPORT,
        ...binary,
        args: [`--disable-extensions-except=${EXTENSION_DIR}`, `--load-extension=${EXTENSION_DIR}`],
        ...(binary.executablePath === undefined && { channel: "chromium" }),
      }),
  );

  await addressAuthCalls(context, clientIp);

  const page = context.pages()[0] ?? (await context.newPage());

  return {
    close: async () => {
      await context.close();
      await rm(profile, { force: true, recursive: true });
    },
    openOverlay: async () => {
      await toggleOverlay(context, page);
    },
    page,
  } satisfies Surface;
};

/** Opens each flow's surface: one shared Chromium for the site, a fresh profile per extension flow. */
export const surfaces = () => {
  let browser: ReturnType<typeof chromium.launch> | undefined;
  let extensionBuilt = false;

  const openWeb = async (clientIp: string) => {
    browser ??= launched(async (binary) => await chromium.launch(binary));

    const shared = await browser;
    const context = await shared.newContext({ viewport: VIEWPORT });

    await addressAuthCalls(context, clientIp);

    return {
      close: async () => {
        await context.close();
      },
      openOverlay: noOverlay,
      page: await context.newPage(),
    } satisfies Surface;
  };

  return {
    close: async () => {
      const shared = await browser;

      await shared?.close();
    },
    open: async (name: SurfaceName, clientIp: string) => {
      if (name === "web") {
        return await openWeb(clientIp);
      }

      if (!extensionBuilt) {
        buildExtension();
        extensionBuilt = true;
      }

      return await openExtension(clientIp);
    },
  };
};
