import type { OwnBuild } from "@repo/contract/build/build-contract";
import type { ReferenceSummary } from "@repo/contract/reference/reference-contract";
import { referenceSlug } from "@repo/contract/reference/reference-schema";
import type { Searchable } from "@repo/contract/reference/reference-search";

/** A component's live preview, width / height. */
export const PREVIEW_RATIO = 4 / 3;

const UNKNOWN_RATIO = 4 / 3;
const MIN_RATIO = 0.6;
const MAX_RATIO = 3;

const DETAILS_HEIGHT = 0.35;

/** What the feed reads of a reference, its owner's or a visitor's view of one. */
export type FeedReference = Pick<
  ReferenceSummary,
  | "author"
  | "createdAt"
  | "description"
  | "files"
  | "id"
  | "links"
  | "name"
  | "ratio"
  | "source"
  | "tags"
>;

export type FeedItem<R extends FeedReference = ReferenceSummary> = Searchable & {
  addedAt: Date;
  id: string;
} & (
    | { component: OwnBuild; kind: "component"; reference: R | null }
    | { kind: "reference"; reference: R }
  );

/** Keeps a very tall or very wide capture from taking over the feed, or vanishing in it. */
export const mediaRatio = (ratio: number | null) =>
  ratio === null || !Number.isFinite(ratio)
    ? UNKNOWN_RATIO
    : Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));

const componentItem = <R extends FeedReference>(component: OwnBuild, reference: R | null) =>
  ({
    addedAt: component.createdAt,
    author: reference?.author ?? null,
    component,
    description: [component.description, reference?.name, reference?.description].join(" "),
    id: component.slug,
    kind: "component",
    links: reference?.links ?? [],
    name: component.name,
    reference,
    source: reference?.source ?? null,
    tags: [...new Set([...component.tags, ...(reference?.tags ?? [])])],
  }) satisfies FeedItem<R>;

const referenceItem = <R extends FeedReference>(reference: R) =>
  ({
    addedAt: reference.createdAt,
    author: reference.author,
    description: reference.description,
    id: referenceSlug(reference.id),
    kind: "reference",
    links: reference.links,
    name: reference.name,
    reference,
    source: reference.source,
    tags: reference.tags,
  }) satisfies FeedItem<R>;

const newestFirst = <R extends FeedReference>(items: FeedItem<R>[]) =>
  items.toSorted((a, b) => b.addedAt.getTime() - a.addedAt.getTime());

/**
 * An owner's components and references as one feed, newest first. A component and the reference it
 * was built from are one item, found by the words and tags of either; a reference built many times
 * folds into each of its components, and one built from many folds in its newest.
 */
export const feedItems = <R extends FeedReference>(components: OwnBuild[], references: R[]) => {
  const built = components.map((component) => {
    const madeFrom = new Set(component.references.map(({ id }) => id));

    return componentItem(
      component,
      references.find((reference) => madeFrom.has(reference.id)) ?? null,
    );
  });

  const folded = new Set(built.map((item) => item.reference?.id));

  return newestFirst<R>([
    ...built,
    ...references.flatMap((reference) =>
      folded.has(reference.id) ? [] : [referenceItem(reference)],
    ),
  ]);
};

/** A visitor's feed, newest first: every public component and every public reference on its own. */
export const publicFeedItems = <R extends FeedReference>(components: OwnBuild[], references: R[]) =>
  newestFirst<R>([
    ...components.map((component) => componentItem<R>(component, null)),
    ...references.map(referenceItem),
  ]);

/** A card's estimated height, as a share of its column's width. */
export const cardHeight = <R extends FeedReference>(item: FeedItem<R>) => {
  if (item.kind === "component") {
    return DETAILS_HEIGHT + 1 / PREVIEW_RATIO;
  }

  return item.reference.files.length === 0
    ? DETAILS_HEIGHT
    : DETAILS_HEIGHT + 1 / mediaRatio(item.reference.ratio);
};
