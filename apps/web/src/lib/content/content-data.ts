import { discoveryTags } from "./discovery-tags.ts";
import { cacheLife } from "next/cache";

import { resolveCover } from "../assets.ts";
import { siteConfig } from "../site-config.ts";
import {
  buildShadcnRegistryItem,
  readContentBySlug,
  readContentIndex,
  readSourceFiles,
} from "./content-fs.ts";
import { readRepoSkill } from "./skills-fs.ts";

export const getAllContent = async () => {
  "use cache";
  cacheLife("max");

  const all = await readContentIndex();

  return all.map((item) => ({ ...item, tags: discoveryTags(item) }));
};

export const getLocalSlugs = async () => {
  const all = await getAllContent();

  return all.filter((c) => c.type === "local").map((c) => c.slug);
};

export const getSourceSlugs = async () => {
  const all = await getAllContent();

  return all.filter((c) => c.type === "local" && !c.upstream).map((c) => c.slug);
};

const NEW_FOR_DAYS = 30;

export const getGalleryCards = async () => {
  "use cache";
  cacheLife("max");

  const newSince = new Date(Date.now() - NEW_FOR_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const all = await getAllContent();

  return all.map((component) => ({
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
  const all = await getAllContent();
  const tagCounts: Record<string, number> = {};

  for (const item of all) {
    for (const tag of item.tags) {
      tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
    }
  }

  return { tagCounts };
};

/** A component's own files, or null when its source is someone else's: hosted, or `upstream`. */
export const getSourceFiles = async (slug: string) => {
  "use cache";
  cacheLife("max");
  const component = await readContentBySlug(slug);

  if (!component || component.type !== "local" || component.upstream) {
    return null;
  }

  return await readSourceFiles(component);
};

export const getShadcnRegistry = async () => {
  "use cache";
  cacheLife("max");
  const all = await readContentIndex();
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
  cacheLife("max");
  const component = await readContentBySlug(slug);

  if (!component || component.type !== "local") {
    return null;
  }

  return await buildShadcnRegistryItem(component);
};

export const getRepoSkills = async (names: readonly string[]) => {
  "use cache";
  cacheLife("max");

  return await Promise.all(names.map(readRepoSkill));
};
