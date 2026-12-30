import { spawn } from "node:child_process";
import { once } from "node:events";
import { glob, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { consola } from "consola";

import { inOrder } from "./in-order.ts";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const referencesRoot = path.join(repoRoot, "references");
const compiler = path.join(repoRoot, "node_modules/tsrs/bin/tsrs");
const previewControlsModule = path.join(repoRoot, "apps/web/src/lib/preview-controls");

const previewCheckSource = (packageRoot: string) =>
  [
    `import type { ComponentType } from ${JSON.stringify(path.join(packageRoot, "node_modules/@types/react/index"))};`,
    `import type { CheckedPreviewControls, ControlValues, PreviewControls } from ${JSON.stringify(previewControlsModule)};`,
    `import * as previewModule from ${JSON.stringify(path.join(packageRoot, "preview"))};`,
    "type ExpectedPreviewModule = typeof previewModule extends { readonly controls: infer Controls }",
    "  ? Controls extends PreviewControls",
    "    ? { controls: CheckedPreviewControls<Controls>; default: ComponentType & ComponentType<ControlValues<Controls>> }",
    "    : { controls: PreviewControls; default: ComponentType }",
    "  : { default: ComponentType };",
    "previewModule satisfies ExpectedPreviewModule;",
    "",
  ].join("\n");

const main = async () => {
  const entries = await readdir(referencesRoot, { withFileTypes: true });

  const slugs = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .toSorted();

  const requested = process.argv.slice(2);
  const unknownSlugs = requested.filter((slug) => !slugs.includes(slug));

  if (unknownSlugs.length > 0) {
    throw new Error(`Unknown content: ${unknownSlugs.join(", ")}`);
  }

  const selected = requested.length > 0 ? [...new Set(requested)] : slugs;
  const configRoot = await mkdtemp(path.join(tmpdir(), "uicapsule-typecheck-"));
  let checked = 0;
  const failed: string[] = [];

  try {
    await inOrder(selected, async (slug) => {
      const packageRoot = path.join(referencesRoot, slug);
      const files: string[] = [];

      for await (const file of glob("**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}", {
        cwd: packageRoot,
        exclude: ["**/node_modules/**", "**/dist/**", "**/.cache/**", "**/.turbo/**"],
      })) {
        files.push(path.join(packageRoot, file));
      }

      if (files.length === 0) {
        return;
      }

      const previewCheck = path.join(configRoot, `${slug}-preview.ts`);
      await writeFile(previewCheck, previewCheckSource(packageRoot));
      files.push(previewCheck);

      const config = path.join(configRoot, `${slug}.json`);
      await writeFile(
        config,
        JSON.stringify({ extends: path.join(repoRoot, "tsconfig.references.json"), files }),
      );

      const child = spawn(process.execPath, [compiler, "--noEmit", "--project", config], {
        cwd: repoRoot,
        stdio: "inherit",
      });

      const closed: unknown[] = await once(child, "close");
      const [exitCode] = closed;
      checked += 1;

      if (exitCode !== 0) {
        failed.push(slug);
      }
    });
  } finally {
    await rm(configRoot, { force: true, recursive: true });
  }

  if (failed.length > 0) {
    consola.error(`Reference typecheck failed: ${failed.join(", ")}`);
    process.exitCode = 1;

    return;
  }

  consola.success(`Typechecked ${checked} references independently.`);
};

try {
  await main();
} catch (error) {
  consola.error(error);
  process.exitCode = 1;
}
