import type { SearchItem } from "@repo/service/search/search-store";

import type { ComponentSummary } from "../references/component-schema.ts";

/** A featured component as the search index reads it, with its whole metadata kept beside. */
export const galleryItem = (component: ComponentSummary) =>
  ({
    addedAt: component.addedAt,
    description: component.description,
    id: component.slug,
    installable: component.type === "local",
    name: component.name,
    record: component,
    slug: component.slug,
    tags: component.tags,
    words: [
      ...(component.authors ?? []).map((author) => author.name),
      ...(component.inspiredBy ?? []).map((source) => source.label),
    ],
  }) satisfies SearchItem;
