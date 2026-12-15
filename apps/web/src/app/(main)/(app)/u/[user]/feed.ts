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
    | { component: OwnComponent; kind: "component"; reference: ReferenceSummary | null }
    | { kind: "reference"; reference: ReferenceSummary }
  );

/** Keeps a very tall or very wide capture from taking over the feed, or vanishing in it. */
export const mediaRatio = (ratio: number | null) =>
  ratio === null || !Number.isFinite(ratio)
    ? UNKNOWN_RATIO
    : Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));

const componentItem = (component: OwnComponent, reference: ReferenceSummary | null) =>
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

const builtInto = ({ builds }: ReferenceSummary, slug: string) =>
  builds.some((build) => build.status === "ready" && build.component?.slug === slug);

/**
 * Components and references as one feed, newest first. A component and the reference it was built
 * from are one item, found by the words and tags of either; a reference built many times folds into
 * each of its components.
 */
export const feedItems = (components: OwnComponent[], references: ReferenceSummary[]) => {
  const built = components.map((component) =>
    componentItem(
      component,
      references.find((reference) => builtInto(reference, component.slug)) ?? null,
    ),
  );

  const folded = new Set(built.map((item) => item.reference?.id));

  return [
    ...built,
    ...references.flatMap((reference) =>
      folded.has(reference.id) ? [] : [referenceItem(reference)],
    ),
  ].toSorted((a, b) => b.addedAt.getTime() - a.addedAt.getTime()) satisfies FeedItem[];
};

/** A card's estimated height, as a share of its column's width. */
export const cardHeight = (item: FeedItem) => {
  if (item.kind === "component") {
    return DETAILS_HEIGHT + 1 / PREVIEW_RATIO;
  }

  return item.reference.files.length === 0
    ? DETAILS_HEIGHT
    : DETAILS_HEIGHT + 1 / mediaRatio(item.reference.ratio);
};
