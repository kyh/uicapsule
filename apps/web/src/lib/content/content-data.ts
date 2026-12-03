import { featuredComponents } from "@repo/service/component/component-showcase";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";

import { resolveCover } from "../assets.ts";
import { siteConfig } from "../site-config.ts";
import {
  buildShadcnRegistryItem,
  readContentBySlug,
  readContentIndex,
  readSourceFiles,
} from "./content-fs.ts";
import { mergeGalleryCards } from "./gallery.ts";
import type { GalleryCard } from "./gallery.ts";
import { readRepoSkill } from "./skills-fs.ts";

export const getAllContent = async () => {
  "use cache";
  cacheLife("max");

  return await readContentIndex();
};

export const getLocalSlugs = async () => {
  const all = await getAllContent();

  return all.filter((c) => c.type === "local").map((c) => c.slug);
};

const NEW_FOR_DAYS = 30;

const newSince = () =>
  new Date(Date.now() - NEW_FOR_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const getCuratedCards = async () => {
  "use cache";
  cacheLife("max");

  const since = newSince();
  const all = await getAllContent();

  return all.map<GalleryCard>((component) => ({
    addedAt: component.addedAt,
    cover: resolveCover(component.cover),
    featured: Boolean(component.featured),
    href: `/ui/${component.slug}`,
    isNew: component.addedAt >= since,
    name: component.name,
    slug: component.slug,
    tags: component.tags,
  }));
};

const FEATURED_CACHE_TAG = "featured-components";

/** Expires every cached read of the featured list, so the gallery reflects a change on its next request. */
export const revalidateFeatured = () => {
  revalidateTag(FEATURED_CACHE_TAG, { expire: 0 });
};

const getFeatured = async () => {
  "use cache";
  cacheLife("minutes");
  cacheTag(FEATURED_CACHE_TAG);

  return await featuredComponents().catch(() => []);
};

const getFeaturedCards = async () => {
  "use cache";
  cacheLife("minutes");
  cacheTag(FEATURED_CACHE_TAG);

  const since = newSince();
  const featured = await getFeatured();

  return featured.map<GalleryCard>((component) => {
    const addedAt = (component.reviewedAt ?? new Date(0)).toISOString().slice(0, 10);

    return {
      addedAt,
      author: component.handle,
      cover: resolveCover(component.cover ?? undefined),
      featured: true,
      href: component.path,
      isNew: addedAt >= since,
      name: component.name,
      slug: `${component.handle}/${component.slug}`,
      tags: component.tags,
    };
  });
};

/** Every gallery card, curated and featured, newest first. */
export const getGalleryCards = async () =>
  mergeGalleryCards(await getCuratedCards(), await getFeaturedCards());

export interface SearchEntry {
  description: string;
  href: string;
  name: string;
  slug: string;
  tags: string[];
}

const getCuratedSearchEntries = async () => {
  "use cache";
  cacheLife("max");
  const all = await getAllContent();

  return all.map<SearchEntry>((component) => ({
    description: component.description,
    href: `/ui/${component.slug}`,
    name: component.name,
    slug: component.slug,
    tags: component.tags,
  }));
};

export const getSearchEntries = async () => {
  const featured = await getFeatured();

  return [
    ...(await getCuratedSearchEntries()),
    ...featured.map<SearchEntry>((component) => ({
      description: component.description,
      href: component.path,
      name: component.name,
      slug: `${component.handle}/${component.slug}`,
      tags: component.tags,
    })),
  ];
};

export const getSourceFiles = async (slug: string) => {
  "use cache";
  cacheLife("max");
  const component = await readContentBySlug(slug);

  if (!component || component.type !== "local") {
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
