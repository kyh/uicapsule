import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  COMPONENT_SHARED_MODULES,
  COMPONENT_SOURCE_DIR,
} from "@repo/contract/component/component-schema";
import react from "@vitejs/plugin-react";
import { defineCommand, runMain } from "citty";
import { consola } from "consola";
import { esmExternalRequirePlugin, build as viteBuild } from "vite";
import type { Rollup } from "vite";

import { EXTRA_ASSET_GLOBS, compilePreviewStylesheet } from "./preview-bundle.ts";

const SOURCE_FILE = /^(?:[\w-][\w.-]*\.(?:tsx?|md)|package\.json)$/u;

const sourceFiles = async (dir: string) => {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });

  const paths = entries
    .filter((entry) => entry.isFile() && SOURCE_FILE.test(entry.name))
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .filter((file) => !file.split(path.sep).includes("node_modules"));

  return await Promise.all(
    paths.map(
      async (file) =>
        [
          `${COMPONENT_SOURCE_DIR}/${file.split(path.sep).join("/")}`,
          new Uint8Array(await readFile(path.join(dir, file))),
        ] as const,
    ),
  );
};

const bundle = async (dir: string, assetBase: string) => {
  const result = await viteBuild({
    assetsInclude: EXTRA_ASSET_GLOBS,
    base: assetBase.endsWith("/") ? assetBase : `${assetBase}/`,
    build: {
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 4096,
      cssCodeSplit: false,
      modulePreload: false,
      reportCompressedSize: false,
      rolldownOptions: {
        input: { index: path.join(dir, "preview.tsx") },
        output: {
          assetFileNames: "assets/[hash][extname]",
          chunkFileNames: "chunks/[hash].js",
          entryFileNames: "[name].js",
        },
        preserveEntrySignatures: "strict",
      },
      target: "es2022",
      write: false,
    },
    configFile: false,
    logLevel: "warn",
    plugins: [react(), esmExternalRequirePlugin({ external: [...COMPONENT_SHARED_MODULES] })],
    publicDir: false,
    root: dir,
  });

  const outputs = (Array.isArray(result) ? result : [result]).filter(
    (output): output is Rollup.RolldownOutput => "output" in output,
  );

  const files = new Map<string, Uint8Array>();
  const css: string[] = [];

  for (const file of outputs.flatMap((output) => output.output)) {
    if (file.type === "chunk") {
      files.set(file.fileName, new TextEncoder().encode(file.code));
    } else if (file.fileName.endsWith(".css")) {
      css.push(String(file.source));
    } else {
      files.set(
        file.fileName,
        file.source instanceof Uint8Array ? file.source : new TextEncoder().encode(file.source),
      );
    }
  }

  const tailwind = await compilePreviewStylesheet(dir, true);
  files.set("index.css", new TextEncoder().encode([tailwind, ...css].join("\n")));

  for (const [file, contents] of await sourceFiles(dir)) {
    files.set(file, contents);
  }

  return files;
};

const main = defineCommand({
  args: {
    "asset-base": {
      description: "The public URL the bundle's assets are served from",
      required: true,
      type: "string",
    },
    dir: {
      description: "Component directory holding preview.tsx",
      required: true,
      type: "positional",
    },
    out: {
      description: "Directory to write the bundle and its source into",
      required: true,
      type: "string",
    },
  },
  meta: {
    description:
      "Build one component's preview.tsx into the plain-ESM bundle /preview-frame/u loads, with its source under source/.",
    name: "bundle:component",
  },
  run: async ({ args }) => {
    const dir = path.resolve(args.dir);

    if (!existsSync(path.join(dir, "preview.tsx"))) {
      throw new Error(`${dir} has no preview.tsx`);
    }

    const files = await bundle(dir, args["asset-base"]);
    const out = path.resolve(args.out);

    await Promise.all(
      [...files].map(async ([file, contents]) => {
        await mkdir(path.dirname(path.join(out, file)), { recursive: true });
        await writeFile(path.join(out, file), contents);
      }),
    );

    consola.success(`Built ${files.size} files into ${out}`);
  },
});

await runMain(main);
