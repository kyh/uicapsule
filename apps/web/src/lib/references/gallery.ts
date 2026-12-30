import { discoveryGroups } from "@repo/contract/reference/shared-tags";
import type { DiscoveryKey } from "@repo/contract/reference/shared-tags";
import { parseGalleryFilter } from "./gallery-filters.ts";
import type { GalleryFilter, GalleryFilterItem } from "./gallery-filters.ts";
import type { Cover } from "#/lib/assets.ts";

/** What a card of an account's component or capture shows beside a featured component's: search finds them, the home page never lists them. */
export interface AccountCard {
  /** A component's live preview, in place of a cover. */
  frame?: string;
  href: string;
  label: string;
}

export interface GalleryCard {
  slug: string;
  name: string;
  tags: string[];
  featured: boolean;
  isNew: boolean;
  cover?: Cover;
  account?: AccountCard;
}

export const DEFAULT_GALLERY_FILTER = parseGalleryFilter(() => null);

interface Dated {
  addedAt: string;
  featured?: boolean;
}

const BATCH_SIZE = 6;
const OLDER_PER_BATCH_ITEM = 2;

const placeDay = <T extends Dated>(day: T[], older: T[]) => {
  if (day.length <= BATCH_SIZE) {
    return [...day, ...older];
  }

  const rest = day.filter((item) => item.featured !== true);

  return [
    ...day.filter((item) => item.featured === true),
    ...rest.flatMap((item, index) => [
      ...older.slice(index * OLDER_PER_BATCH_ITEM, (index + 1) * OLDER_PER_BATCH_ITEM),
      item,
    ]),
    ...older.slice(rest.length * OLDER_PER_BATCH_ITEM),
  ];
};

/**
 * Orders newest-first components for the gallery. A day that added more than a handful leads with
 * its featured ones, and spreads the rest through the older work instead of burying it.
 */
export const mixBatches = <T extends Dated>(newestFirst: T[]): T[] => {
  const date = newestFirst[0]?.addedAt;
  const next = newestFirst.findIndex((item) => item.addedAt !== date);

  return next === -1
    ? newestFirst
    : placeDay(newestFirst.slice(0, next), mixBatches(newestFirst.slice(next)));
};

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
