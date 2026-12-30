import { galleryEntry, searchEntries } from "../agent/mcp-catalog.ts";

import type { ComponentSummary } from "../references/component-schema.ts";
import type { SearchInput } from "./query.ts";

/**
 * Gallery results ranked by their words, for when the search index is unavailable. A visual
 * search (an image or colours) has nothing to rank by without the index, so it finds nothing.
 */
export const fallbackResults = (all: ComponentSummary[], input: SearchInput) => {
  if (input.image !== undefined || (input.colors?.length ?? 0) > 0) {
    return [];
  }

  const entries = all.flatMap((item) =>
    input.installable === undefined || (item.type === "local") === input.installable
      ? [galleryEntry(item)]
      : [],
  );

  return searchEntries(entries, { ...input, limit: input.limit + input.offset })
    .results.slice(input.offset)
    .map((entry) => ({
      colors: [],
      name: entry.name,
      preview: entry.cover?.type === "video" ? entry.cover.poster : entry.cover?.url,
      slug: entry.id,
      tags: entry.tags,
    }));
};
