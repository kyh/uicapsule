import { discoveryTags } from "./discovery-tags.ts";
import { cacheLife } from "next/cache";
import { z } from "zod";

import { assetUrl, resolveCover } from "../assets.ts";
import { siteCommit } from "../env.ts";
import { siteConfig } from "../site-config.ts";
import {
  buildForwardedItem,
  buildShadcnRegistryItem,
  readComponentBySlug,
  readComponentIndex,
  readSourceFiles,
} from "./component-fs.ts";
import { mixBatches } from "./gallery.ts";
import { readRepoSkill } from "./skills-fs.ts";
import {
  STORED_BUILD_FILE,
  storedBuildSchema,
  storedBuildsFolder,
  withStoredFiles,
} from "./stored-build.ts";
import { backupFolder, upstreamItem, upstreamOf } from "./upstream.ts";

import type { LocalComponentSummary } from "./component-schema.ts";

export const getAllComponents = async () => {
  "use cache";
  cacheLife("max");

  const all = await readComponentIndex();

  return all.map((item) => ({ ...item, tags: discoveryTags(item) }));
};

export const getLocalSlugs = async () => {
  const all = await getAllComponents();

  return all.filter((c) => c.type === "local").map((c) => c.slug);
};

export const getSourceSlugs = async () => {
  const all = await getAllComponents();

  return all.filter((c) => c.type === "local" && !c.upstream).map((c) => c.slug);
};

const NEW_FOR_DAYS = 30;

export const getGalleryCards = async () => {
  "use cache";
  cacheLife("max");

  const newSince = new Date(Date.now() - NEW_FOR_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const all = await getAllComponents();

  return mixBatches(all).map((component) => ({
    cover: resolveCover(component.cover),
    featured: Boolean(component.featured),
    isNew: component.addedAt >= newSince,
    name: component.name,
    slug: component.slug,
    tags: component.tags,
  }));
};

export interface SearchMenu {
  tagCounts: Record<string, number>;
}

export const getSearchEntries = async () => {
  "use cache";
  cacheLife("max");
  const all = await getAllComponents();
  const tagCounts: Record<string, number> = {};

  for (const item of all) {
    for (const tag of item.tags) {
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    }
  }

  return { tagCounts };
};

const STORED_BUILD_WAIT_MS = 5000;

const getStoredBuild = async (slug: string) => {
  "use cache";
  cacheLife("minutes");
  const component = await readComponentBySlug(slug);
  const commit = siteCommit();

  if (component?.type !== "local" || !component.builtOn || commit === undefined) {
    return null;
  }

  const key = `${storedBuildsFolder(slug, component.builtOn)}/${commit}/${STORED_BUILD_FILE}`;

  try {
    const response = await fetch(`${assetUrl(key)}?at=${Date.now()}`, {
      signal: AbortSignal.timeout(STORED_BUILD_WAIT_MS),
    });

    return response.ok ? storedBuildSchema.parse(await response.json()) : null;
  } catch {
    return null;
  }
};

/** Where a component's stored build loads from, or null when the deployment's own is the newest. */
export const getStoredBundle = async (slug: string) => {
  const stored = await getStoredBuild(slug);

  return stored && assetUrl(stored.bundle);
};

const readNewestFiles = async (component: LocalComponentSummary) => {
  const [files, stored] = await Promise.all([
    readSourceFiles(component),
    component.builtOn ? getStoredBuild(component.slug) : null,
  ]);

  return component.builtOn && stored ? withStoredFiles(files, component.builtOn, stored) : files;
};

/** A component's own files, or null when its source is someone else's: hosted, or `upstream`. */
export const getSourceFiles = async (slug: string) => {
  "use cache";
  const component = await readComponentBySlug(slug);

  if (!component || component.type !== "local" || component.upstream) {
    cacheLife("max");

    return null;
  }

  if (component.builtOn) {
    cacheLife("minutes");
  } else {
    cacheLife("max");
  }

  return await readNewestFiles(component);
};

export const getShadcnRegistry = async () => {
  "use cache";
  cacheLife("max");
  const all = await readComponentIndex();
  const locals = all.filter((component) => component.type === "local");

  const items = await Promise.all(
    locals.map(async (component) => {
      const { files, ...item } = await buildShadcnRegistryItem(component);

      return {
        ...item,
        files: files.map(({ type, path, target }) => ({ path, target, type })),
      };
    }),
  );

  return {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    homepage: siteConfig.url,
    items,
    name: "uicapsule",
  };
};

export const getShadcnRegistryItem = async (slug: string) => {
  "use cache";
  const component = await readComponentBySlug(slug);

  if (!component || component.type !== "local") {
    cacheLife("max");

    return null;
  }

  if (component.builtOn) {
    cacheLife("minutes");
  } else {
    cacheLife("max");
  }

  return await buildShadcnRegistryItem(component, readNewestFiles);
};

const backupRegistrySchema = z.object({
  items: z.array(
    z.looseObject({
      files: z.array(z.looseObject({ path: z.string() })).default([]),
      name: z.string(),
    }),
  ),
});

const readBackup = async (folder: string, file: string) => {
  const response = await fetch(assetUrl(`${folder}/${encodeURI(file)}`));

  if (!response.ok) {
    throw new Error(`${response.status} for ${file} in our backup, ${folder}`);
  }

  return await response.text();
};

/** One item of an `upstream` component, by its `<registry>/<item>` path, from our backup, or null. */
export const getUpstreamItem = async (slug: string, path: string) => {
  const component = await readComponentBySlug(slug);
  const upstream = component ? upstreamOf(component) : null;
  const wanted = upstream && upstreamItem(upstream.registries, path);

  if (component?.type !== "local" || !wanted) {
    return null;
  }

  const folder = backupFolder(wanted.address);

  if (folder === null) {
    return buildForwardedItem(component, path);
  }

  const registry = backupRegistrySchema.parse(
    JSON.parse(await readBackup(folder, "registry.json")),
  );

  const item = registry.items.find(({ name }) => name === wanted.item);

  return item
    ? {
        $schema: "https://ui.shadcn.com/schema/registry-item.json",
        ...item,
        files: await Promise.all(
          item.files.map(async (file) => ({
            ...file,
            content: await readBackup(folder, file.path),
          })),
        ),
      }
    : null;
};

const directorySchema = z.array(z.object({ name: z.string(), url: z.string() }));

const getRegistryDirectory = async () => {
  "use cache";
  cacheLife("days");
  const response = await fetch("https://ui.shadcn.com/r/registries.json");

  return directorySchema.parse(await response.json());
};

const registryTemplate = async (address: string) => {
  if (!address.startsWith("@")) {
    const folder = backupFolder(address);

    return folder === null ? address : assetUrl(`${folder}/{name}.json`);
  }

  const directory = await getRegistryDirectory();

  return directory.find((entry) => entry.name === address)?.url ?? null;
};

/** Where an `upstream` component's registry lists its items, or null when it has no such registry. */
export const getUpstreamListing = async (slug: string, registry: string) => {
  const component = await readComponentBySlug(slug);
  const registries = component ? upstreamOf(component)?.registries : undefined;
  const address = new Map(Object.entries(registries ?? {})).get(registry);
  const template = address === undefined ? null : await registryTemplate(address);

  return template === null ? null : template.replace("{name}", "registry");
};

export const getRepoSkills = async (names: readonly string[]) => {
  "use cache";
  cacheLife("max");

  return await Promise.all(names.map(readRepoSkill));
};
