import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { defineCommand, runMain } from "citty";
import { consola } from "consola";
import { chromium } from "playwright";
import type { Route } from "playwright";

import {
  previewShellHeaders,
  renderComponentShell,
} from "../apps/web/src/lib/references/preview-shell.ts";
import { BUILT_ON_CHECKS } from "./built-on-checks.ts";
import { chromiumPath } from "./env.ts";
import { inOrder } from "./in-order.ts";
import { repoRoot, webRoot } from "./preview-bundle.ts";
import { readBuiltOn } from "./upstream-source.ts";

const SITE = "https://preview.test";
const RUNTIME = "/previews/_runtime/";
const WAIT_MS = 15_000;

const fileFor = (url: string, out: string, assetBase: string) => {
  if (url.startsWith(`${assetBase}/`)) {
    return path.join(out, url.slice(assetBase.length + 1));
  }

  return url.startsWith(`${SITE}${RUNTIME}`)
    ? path.join(webRoot, "public", new URL(url).pathname)
    : null;
};

const answer = async (route: Route, { out, assetBase }: { out: string; assetBase: string }) => {
  const url = route.request().url();
  const file = fileFor(url, out, assetBase);

  if (url === `${SITE}/`) {
    const { body } = renderComponentShell({ entry: assetBase, name: "Check", shellOrigin: "" });
    await route.fulfill({ body, headers: previewShellHeaders });
  } else if (file !== null && existsSync(file)) {
    await route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      path: file,
    });
  } else {
    await route.abort();
  }
};

// WARNING: this runs code nobody reviewed: keep the browser's sandbox on, and answer every request from here so none leaves.
const checkInBrowser = async (slug: string, out: string, assetBase: string) => {
  const browser = await chromium.launch({
    chromiumSandbox: process.getuid?.() !== 0,
    executablePath: chromiumPath(),
  });

  try {
    const page = await browser.newPage({
      reducedMotion: "reduce",
      viewport: { height: 800, width: 1280 },
    });

    const errors: string[] = [];

    page.setDefaultTimeout(WAIT_MS);
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });
    await page.route("**/*", async (route) => {
      await answer(route, { assetBase, out });
    });

    const exercise = async () => {
      await page.goto(`${SITE}/`);
      await page.locator("#root > *").first().waitFor();
      await BUILT_ON_CHECKS.get(slug)?.(page);
    };

    const [outcome] = await Promise.allSettled([exercise()]);

    if (errors.length > 0) {
      throw new Error(`references/${slug} throws in the browser:\n${errors.join("\n")}`);
    }

    if (outcome.status === "rejected") {
      throw new Error(`references/${slug} doesn't work in a browser`, { cause: outcome.reason });
    }
  } finally {
    await browser.close();
  }
};

const check = async (slug: string, out: string, assetBase: string) => {
  execFileSync(
    process.execPath,
    ["scripts/bundle-component.ts", `references/${slug}`, "--out", out, "--asset-base", assetBase],
    { cwd: repoRoot, stdio: "inherit" },
  );
  await checkInBrowser(slug, out, assetBase);
  consola.success(`references/${slug} works in a browser`);
};

const main = defineCommand({
  args: {
    "asset-base": {
      default: "https://assets.test/build",
      description: "The public URL the bundle will load from",
      type: "string",
    },
    out: { description: "Keep the bundle in this directory", type: "string" },
    slug: { description: "One component, instead of all", required: false, type: "positional" },
  },
  meta: {
    description:
      "Bundle each component built on someone's source and use it in a browser. Needs `pnpm build:previews` first.",
    name: "check:built-on",
  },
  run: async ({ args }) => {
    const slugs = readBuiltOn()
      .map(({ slug }) => slug)
      .filter((slug) => args.slug === undefined || slug === args.slug);

    await inOrder(slugs, async (slug) => {
      const out = args.out ?? mkdtempSync(path.join(tmpdir(), "uicapsule-built-on-"));

      try {
        await check(slug, path.resolve(out), args["asset-base"]);
      } finally {
        if (args.out === undefined) {
          rmSync(out, { force: true, recursive: true });
        }
      }
    });
  },
});

await runMain(main);
