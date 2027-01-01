import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import type { z } from "zod";

import { siteConfig } from "../site-config.ts";

import {
  componentMetaSchema,
  componentPackageSchema,
  gallerySlugSchema,
} from "./component-schema.ts";

import { shadcnAddress, upstreamGuide, upstreamItem } from "./upstream.ts";

import type { LocalComponentSummary, SourceFile } from "./component-schema.ts";

const referencesRoot = path.resolve(process.cwd(), "..", "..", "references");

const IGNORED_SOURCE_SEGMENTS = new Set(["node_modules", "dist", ".turbo", ".cache"]);

const SOURCE_FILE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".css",
  ".json",
  ".md",
]);

const IGNORED_SOURCE_FILES = new Set(["meta.json", "package-lock.json", "pnpm-lock.yaml"]);

const readJson = async <T>(filePath: string, schema: z.ZodType<T>) => {
  try {
    const parsed = schema.safeParse(JSON.parse(await readFile(filePath, "utf-8")));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

export const readSourceFiles = async (component: LocalComponentSummary) => {
  const root = path.join(referencesRoot, component.slug);
  const files: SourceFile[] = [];

  const walk = async (dir: string) => {
    const entries = await readdir(dir, { withFileTypes: true });
    await Promise.all(
      entries.map(async (entry) => {
        if (IGNORED_SOURCE_SEGMENTS.has(entry.name)) {
          return;
        }

        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          await walk(full);

          return;
        }

        if (!entry.isFile()) {
          return;
        }

        if (IGNORED_SOURCE_FILES.has(entry.name)) {
          return;
        }

        const ext = entry.name.slice(entry.name.lastIndexOf("."));

        if (!SOURCE_FILE_EXTENSIONS.has(ext)) {
          return;
        }

        const code = await readFile(full, "utf-8");
        files.push({ code, path: `/${path.relative(root, full).replaceAll("\\", "/")}` });
      }),
    );
  };

  await walk(root);

  return files.toSorted((a, b) => a.path.localeCompare(b.path));
};

export const readComponentIndex = cache(async () => {
  const entries = await readdir(referencesRoot, { withFileTypes: true });

  const slugs = entries
    .filter((entry) => entry.isDirectory() && gallerySlugSchema.safeParse(entry.name).success)
    .map((entry) => entry.name)
    .toSorted();

  const components = await Promise.all(
    slugs.map(async (slug) => {
      const meta = await readJson(
        path.join(referencesRoot, slug, "meta.json"),
        componentMetaSchema,
      );

      if (!meta) {
        return null;
      }

      if (meta.type === "local") {
        const preview = await stat(path.join(referencesRoot, slug, "preview.tsx")).catch(
          () => null,
        );

        if (preview?.isFile() !== true) {
          return null;
        }
      }

      return Object.assign(meta, { slug });
    }),
  );

  return components
    .filter((component) => component !== null)
    .toSorted((a, b) => b.addedAt.localeCompare(a.addedAt) || a.slug.localeCompare(b.slug));
});

export const readComponentBySlug = async (slug: string) => {
  const all = await readComponentIndex();

  return all.find((component) => component.slug === slug) ?? null;
};

const registryFields = (component: LocalComponentSummary) => ({
  $schema: "https://ui.shadcn.com/schema/registry-item.json",
  author: "Kaiyu Hsu <uicapsule@kyh.io>",
  categories: component.tags,
  description: component.description,
  homepage: `${siteConfig.url}/ui/${component.slug}`,
  name: component.slug,
  registryDependencies: [],
  title: component.name,
  type: "registry:item" as const,
});

/**
 * A component as `shadcn add` takes it. Every file is a `registry:file` with a target and the item
 * is a `registry:item`, which the CLI installs into any project, with no components.json. One whose
 * source is `upstream` carries no files: installing it prints how to install its items.
 */
export const buildShadcnRegistryItem = async (
  component: LocalComponentSummary,
  readFiles: typeof readSourceFiles = readSourceFiles,
) => {
  if (component.upstream) {
    return {
      ...registryFields(component),
      dependencies: [],
      devDependencies: [],
      docs: upstreamGuide(component.slug, component.upstream),
      files: [],
    };
  }

  const [pkg, sourceFiles] = await Promise.all([
    readJson(path.join(referencesRoot, component.slug, "package.json"), componentPackageSchema),
    readFiles(component),
  ]);

  const dependencies = [
    ...new Set([
      ...Object.keys(pkg?.dependencies ?? {}),
      ...Object.keys(pkg?.peerDependencies ?? {}),
    ]),
  ].filter((dependency) => dependency !== "react" && dependency !== "react-dom");

  const devDependencies = Object.keys(pkg?.devDependencies ?? {}).filter(
    (dep) => !["@types/react", "@types/react-dom", "typescript"].includes(dep),
  );

  return {
    ...registryFields(component),
    dependencies,
    devDependencies,
    files: sourceFiles
      .filter(({ path: filePath }) => filePath !== "/package.json")
      .map(({ path: filePath, code }) => ({
        content: code,
        path: filePath,
        target: `uicapsule/${component.slug}${filePath}`,
        type: "registry:file" as const,
      })),
  };
};

/**
 * One item of an `upstream` component whose registry is a site of its own, which we keep no copy of:
 * nothing but a dependency on the author's item, which the CLI then installs from them.
 */
export const buildForwardedItem = (component: LocalComponentSummary, itemPath: string) => {
  const upstream = component.upstream && upstreamItem(component.upstream.registries, itemPath);

  if (!upstream) {
    return null;
  }

  const address = shadcnAddress(upstream);

  return {
    ...registryFields(component),
    description: `Installs ${address}, from its author's own registry.`,
    files: [],
    name: `${component.slug}/${itemPath}`,
    registryDependencies: [address],
    title: upstream.item,
  };
};
