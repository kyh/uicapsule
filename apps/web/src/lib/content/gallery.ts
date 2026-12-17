import { discoveryGroups } from "./content-categories.ts";
import type { DiscoveryKey } from "./content-categories.ts";
import { parseGalleryFilter } from "./gallery-filters.ts";
import type { GalleryFilter, GalleryFilterItem } from "./gallery-filters.ts";
import type { Cover } from "#/lib/assets.ts";

export interface GalleryCard {
  slug: string;
  name: string;
  tags: string[];
  featured: boolean;
  isNew: boolean;
  cover?: Cover;
}

export const DEFAULT_GALLERY_FILTER = parseGalleryFilter(() => null);

const groupKeys = new Set<string>(discoveryGroups.map(({ key }) => key));

const tagFilters = (filter: GalleryFilter) =>
  filter.filters.filter((item) => groupKeys.has(item.id));

const matches = (card: GalleryCard, item: GalleryFilterItem) => {
  const values = Array.isArray(item.value) ? item.value : [item.value];
  const hit = values.some((slug) => card.tags.includes(slug));

  return item.operator === "notInArray" ? !hit : hit;
};

/** Discovery filters: "has any of" within a group, "has none of" excludes, and groups combine with AND. Search columns rank elsewhere. */
export const filterGallery = (cards: GalleryCard[], filter: GalleryFilter) => {
  const active = tagFilters(filter);
  const visible = cards.filter((card) => active.every((item) => matches(card, item)));

  return filter.view === "recommended"
    ? visible.toSorted((a, b) => Number(b.featured) - Number(a.featured))
    : visible;
};

const axes = new Map<string, DiscoveryKey>();

for (const { key, options } of discoveryGroups) {
  for (const { slug } of options) {
    axes.set(slug, key);
  }
}

export const countFilters = (cards: GalleryCard[], filter: GalleryFilter) => {
  const counts: Record<string, number> = {};
  const active = tagFilters(filter);

  for (const card of cards) {
    const missed = active.filter((item) => !matches(card, item));

    if (missed.length > 1) {
      continue;
    }

    for (const tag of card.tags) {
      if (!missed.length || axes.get(tag) === missed[0]?.id) {
        counts[tag] = (counts[tag] ?? 0) + 1;
      }
    }
  }

  return counts;
};
