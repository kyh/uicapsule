import path from "node:path";
import tailwindcss from "@tailwindcss/postcss";
import postcss from "postcss";

import { PREVIEW_SHELL_CLASSES } from "../apps/web/src/lib/references/preview-shell.ts";
import { readBuiltOn, upstreamFolder } from "./upstream-source.ts";

export const repoRoot = path.resolve(import.meta.dirname, "..");
export const webRoot = path.join(repoRoot, "apps/web");

export const runtimeModule = path.join(webRoot, "src/lib/references/preview-runtime.ts");
export const themeStylesheet = path.join(repoRoot, "packages/ui/src/styles/theme.css");
const SHELL_CLASSES = Object.values(PREVIEW_SHELL_CLASSES).join(" ");

/** Asset types a preview may import that Vite doesn't treat as assets on its own (3D models, HDRIs). */
export const EXTRA_ASSET_GLOBS = ["**/*.glb", "**/*.gltf", "**/*.hdr"];

/** Source of the generated entry module that styles and boots one preview inside its frame. */
export const previewEntry = (previewFile: string, stylesheet: string) =>
  [
    `import ${JSON.stringify(stylesheet)};`,
    `import * as previewModule from ${JSON.stringify(previewFile)};`,
    `import { startPreview } from ${JSON.stringify(runtimeModule)};`,
    "startPreview(previewModule);",
  ].join("\n");

/**
 * Dev-only source appended to a `preview.tsx`: React Refresh alone would reload the frame on
 * every edit, since `controls` is not a component, so the runtime keeps it out of the refresh
 * boundary and applies a changed one through this module's own accept.
 */
export const previewHotFooter = (previewFile: string) =>
  [
    `import { hotPreviewModule as __uicapsuleHotPreviewModule } from ${JSON.stringify(runtimeModule)};`,
    "if (import.meta.hot) {",
    `  import.meta.hot.accept(__uicapsuleHotPreviewModule(${JSON.stringify(previewFile)}));`,
    "}",
  ].join("\n");

/**
 * The Tailwind stylesheet for one component directory: theme tokens plus only the classes it uses. Tailwind
 * skips what git ignores, so the code a component is built on is named as a source.
 */
export const compilePreviewStylesheet = async (base: string, optimize: boolean) => {
  const sources = readBuiltOn()
    .map(({ builtOn, slug }) => upstreamFolder(slug, builtOn))
    .filter((folder) => path.dirname(folder) === path.resolve(base))
    .map((folder) => `@source ${JSON.stringify(folder)};\n`);

  const result = await postcss([tailwindcss({ base, optimize })]).process(
    `@import ${JSON.stringify(themeStylesheet)};\n@source inline(${JSON.stringify(SHELL_CLASSES)});\n${sources.join("")}`,
    { from: path.join(base, "preview.tailwind.css") },
  );

  return result.css;
};
