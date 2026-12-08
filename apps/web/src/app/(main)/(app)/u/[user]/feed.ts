import type { OwnComponent } from "@repo/contract/component/component-contract";
import type { ReferenceSummary } from "@repo/contract/reference/reference-contract";
import type { Searchable } from "@repo/contract/reference/reference-search";

/** A component's live preview, width / height. */
export const PREVIEW_RATIO = 4 / 3;

const UNKNOWN_RATIO = 4 / 3;
const MIN_RATIO = 0.6;
const MAX_RATIO = 3;

const DETAILS_HEIGHT = 0.35;

export type FeedItem = Searchable & { addedAt: Date; id: string } & (
    | { component: OwnComponent; kind: "component" }
    | { kind: "reference"; reference: ReferenceSummary }
  );

/** Keeps a very tall or very wide capture from taking over the feed, or vanishing in it. */
export const mediaRatio = (ratio: number | null) =>
  ratio === null || !Number.isFinite(ratio)
    ? UNKNOWN_RATIO
    : Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));

const componentItem = (component: OwnComponent) =>
  ({
    addedAt: component.createdAt,
    author: null,
    component,
    description: component.description,
    id: component.slug,
    kind: "component",
    links: [],
    name: component.name,
    source: null,
    tags: component.tags,
  }) satisfies FeedItem;

const referenceItem = (reference: ReferenceSummary) =>
  ({
    addedAt: reference.createdAt,
    author: reference.author,
    description: reference.description,
    id: `ref_${reference.id}`,
    kind: "reference",
    links: reference.links,
    name: reference.name,
    reference,
    source: reference.source,
    tags: reference.tags,
  }) satisfies FeedItem;

/** Components and references as one feed, newest first. */
export const feedItems = (components: OwnComponent[], references: ReferenceSummary[]) =>
  [...components.map<FeedItem>(componentItem), ...references.map<FeedItem>(referenceItem)].toSorted(
    (a, b) => b.addedAt.getTime() - a.addedAt.getTime(),
  );

/** A card's estimated height, as a share of its column's width. */
export const cardHeight = (item: FeedItem) => {
  if (item.kind === "component") {
    return DETAILS_HEIGHT + 1 / PREVIEW_RATIO;
  }

  return item.reference.files.length === 0
    ? DETAILS_HEIGHT
    : DETAILS_HEIGHT + 1 / mediaRatio(item.reference.ratio);
};
