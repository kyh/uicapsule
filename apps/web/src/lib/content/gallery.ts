import { discoveryGroups, parseGalleryFilter } from "./content-categories.ts";
import type { DiscoveryKey, GalleryFilter } from "./content-categories.ts";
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

const matches = (card: GalleryCard, selected: string[]) =>
  !selected.length || selected.some((slug) => card.tags.includes(slug));

export const filterGallery = (cards: GalleryCard[], filter: GalleryFilter) => {
  const visible = cards.filter((card) =>
    discoveryGroups.every(({ key }) => matches(card, filter[key])),
  );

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
  const active = discoveryGroups.filter(({ key }) => filter[key].length);

  for (const card of cards) {
    const missed = active.filter(({ key }) => !matches(card, filter[key]));

    if (missed.length > 1) {
      continue;
    }

    for (const tag of card.tags) {
      if (!missed.length || axes.get(tag) === missed[0]?.key) {
        counts[tag] = (counts[tag] ?? 0) + 1;
      }
    }
  }

  return counts;
};
