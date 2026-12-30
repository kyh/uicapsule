import type { SearchItem } from "@repo/service/search/search-store";

import type { BuildSummary } from "../builds/build-schema.ts";

/** A featured build as the search index reads it, with its whole metadata kept beside. */
export const galleryItem = (build: BuildSummary) =>
  ({
    addedAt: build.addedAt,
    description: build.description,
    id: build.slug,
    installable: build.type === "local",
    name: build.name,
    record: build,
    slug: build.slug,
    tags: build.tags,
    words: [
      ...(build.authors ?? []).map((author) => author.name),
      ...(build.inspiredBy ?? []).map((source) => source.label),
    ],
  }) satisfies SearchItem;
