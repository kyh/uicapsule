import "server-only";
import { findBuild, isPublished } from "../build/build-store.ts";
import type { PublishedBuild } from "../build/build-store.ts";
import { defaultIndexing, entryDocument } from "./entry-document.ts";
import type { Indexing } from "./entry-document.ts";
import { catalogSearch } from "./search-store.ts";

/** A published build as search reads it. */
export const buildDraft = (build: PublishedBuild) => ({
  description: "",
  item: {
    addedAt: build.publishedAt.toISOString(),
    description: build.description,
    id: build.id,
    installable: false,
    name: build.name,
    slug: build.slug,
    tags: build.tags,
    words: build.tags,
  },
  source: { buildId: build.id },
});

/** Writes one published build to the index. */
export const writeBuild = async (
  build: PublishedBuild,
  indexing: Indexing,
  { patient = false }: { patient?: boolean } = {},
) => {
  await catalogSearch().write([await entryDocument(buildDraft(build), indexing, { patient })]);
};

/**
 * Puts a published build in the search index as it is now. It never throws: a build that can't be
 * indexed is still published, and the next index sync picks it up.
 */
export const indexBuild = async (id: string, indexing: Indexing = defaultIndexing()) => {
  try {
    const row = await findBuild(id);

    if (row && isPublished(row)) {
      await writeBuild(row, indexing);
    }
  } catch (error) {
    console.error("[search] build not indexed", error instanceof Error ? error.message : error);
  }
};
