"use client";

import { Suspense, useMemo, useState } from "react";
import { useIndexedTags } from "#/lib/search/use-indexed-tags.ts";
import Link from "next/link";
import { Button } from "@repo/ui/components/button";
import { SlidersHorizontalIcon } from "lucide-react";
import { GALLERY_ID } from "#/components/apply-search.ts";
import { requestSearch } from "#/components/search-request.ts";

import { discoveryGroups } from "#/lib/references/gallery-categories.ts";
import type { FacetOption, DiscoveryKey } from "#/lib/references/gallery-categories.ts";
import { isSearching, searchOf } from "#/lib/references/gallery-filters.ts";
import type { GalleryFilter } from "#/lib/references/gallery-filters.ts";
import { useSearchRanking } from "#/lib/search/use-search.ts";
import { AppliedFilters } from "./applied-filters.tsx";
import { countFilters, DEFAULT_GALLERY_FILTER, filterGallery } from "#/lib/references/gallery.ts";
import type { GalleryCard } from "#/lib/references/gallery.ts";
import { ComponentPreview, ComponentPreviewSkeleton } from "./component-preview.tsx";
import { FilterBar } from "./filter-bar.tsx";
import type { Facet } from "./filter-bar.tsx";
import { UrlFilter } from "./url-filter.tsx";

const gridClassname =
  "hatch isolate grid gap-px *:shadow-[0_0_0_1px_var(--rule)] md:h-auto md:grid-cols-10 md:grid-rows-2 md:*:col-span-2 md:[&>*:nth-child(10n+1)]:col-span-4 md:[&>*:nth-child(10n+1)]:row-span-2 md:[&>*:nth-child(10n+1)]:h-auto";

const chipsClassname =
  "flex min-w-0 flex-1 items-center gap-2 max-md:-my-2.5 max-md:-ml-4 max-md:overflow-x-auto max-md:py-2.5 max-md:pr-8 max-md:pl-4 max-md:[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] max-md:[scrollbar-width:none] md:flex-wrap";

const pinnedFacets = new Set<DiscoveryKey>(["element", "style"]);

const withCounts = (options: FacetOption[], counts: Record<string, number>) =>
  options.map((option) => ({ ...option, count: counts[option.slug] ?? 0 }));

const sortFacet = {
  defaultOption: { name: "Recently added" },
  key: "view",
  label: "Recently added",
  mode: "single",
  options: [{ name: "Recommended", slug: "recommended" }],
  searchable: false,
} satisfies Facet;

const groupFacets = (cards: GalleryCard[], filter: GalleryFilter) => {
  const counts = countFilters(cards, filter);

  return discoveryGroups.map(
    ({ key, label, options }) =>
      ({
        key,
        label,
        mode: "multi",
        options: withCounts(options, counts),
        searchable: true,
      }) satisfies Facet,
  );
};

const SKELETON_CARDS = 14;

const skeletonCards = Array.from({ length: SKELETON_CARDS }, (_, index) => index);

const noMatches = "No references found with the selected filters.";

const rankingMessage = (ranking?: { error: boolean; missing: boolean }) => {
  if (ranking?.missing === true) {
    return "That screenshot is no longer in this tab. Search with it again.";
  }

  return ranking?.error === true ? "Search is unavailable right now." : noMatches;
};

const GalleryGrid = ({
  cards,
  filter,
  pending = false,
  empty = noMatches,
  notice,
}: {
  cards: GalleryCard[];
  filter: GalleryFilter;
  pending?: boolean;
  empty?: string;
  notice?: string;
}) => {
  const visible = filterGallery(
    cards,
    isSearching(filter) ? { ...filter, view: "recent" } : filter,
  );

  const blank = visible.length === 0;
  const searching = blank && pending;
  const groups = groupFacets(cards, filter);
  const pinned = groups.filter((facet) => pinnedFacets.has(facet.key));

  return (
    <>
      <div className="rule-b hatch flex min-h-14 items-center gap-2 px-4 py-2.5 sm:min-h-16">
        {filter.filters.length === 0 && (
          <Button variant="outline" size="sm" className="shrink-0" onClick={requestSearch}>
            <SlidersHorizontalIcon aria-hidden="true" />
            Filters
          </Button>
        )}
        <FilterBar
          facets={pinned}
          filter={filter}
          className="max-md:hidden"
          collapsed={filter.filters.length > 0}
        />
        {filter.filters.length > 0 && (
          <div className={chipsClassname}>
            <AppliedFilters filter={filter} facets={groups} />
          </div>
        )}
        {notice !== undefined && (
          <output className="text-muted-foreground ml-auto shrink-0 text-xs max-sm:hidden">
            {notice}
          </output>
        )}
        <FilterBar
          facets={isSearching(filter) ? [] : [sortFacet]}
          filter={filter}
          className="ml-auto"
        />
      </div>
      <output className="sr-only">{searching && "Searching…"}</output>
      <div className={blank && !searching ? undefined : gridClassname} aria-busy={pending}>
        {searching && skeletonCards.map((card) => <ComponentPreviewSkeleton key={card} />)}
        {blank && !searching && (
          <div className="bg-background text-muted-foreground flex min-h-[calc(100dvh-(--spacing(48)))] items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <h2>{empty}</h2>
              <Button variant="outline" render={<Link href="/" />} nativeButton={false}>
                Reset Filters
              </Button>
            </div>
          </div>
        )}
        {visible.map((card, index) => (
          <ComponentPreview
            key={card.slug}
            slug={card.slug}
            name={card.name}
            index={index}
            tags={card.tags}
            isNew={card.isNew}
            cover={card.cover}
            account={card.account}
          />
        ))}
      </div>
    </>
  );
};

const RankedGrid = ({ cards, filter }: { cards: GalleryCard[]; filter: GalleryFilter }) => {
  const ranking = useSearchRanking(searchOf(filter));
  const bySlug = useMemo(() => new Map(cards.map((card) => [card.slug, card])), [cards]);

  const ranked = (ranking?.results ?? []).flatMap(({ card, name, slug, tags }) => {
    if (card) {
      const { cover, ...account } = card;

      return [{ account, cover, featured: false, isNew: false, name, slug, tags }];
    }

    return bySlug.get(slug) ?? [];
  });

  return (
    <GalleryGrid
      cards={ranked}
      filter={filter}
      pending={ranking?.pending ?? true}
      empty={rankingMessage(ranking)}
      notice={
        ranking?.limited === true
          ? "AI search limit reached for this hour, showing standard results"
          : undefined
      }
    />
  );
};

export const Gallery = ({ cards: original }: { cards: GalleryCard[] }) => {
  const extras = useIndexedTags();

  const cards = useMemo(
    () =>
      original.map((card) =>
        extras[card.slug]
          ? { ...card, tags: [...new Set([...card.tags, ...(extras[card.slug] ?? [])])] }
          : card,
      ),
    [original, extras],
  );

  const [filter, setFilter] = useState(DEFAULT_GALLERY_FILTER);

  return (
    <div id={GALLERY_ID} className="min-h-[calc(100dvh-(--spacing(16)))] scroll-mt-16">
      <Suspense>
        <UrlFilter onChange={setFilter} />
      </Suspense>
      {isSearching(filter) ? (
        <RankedGrid cards={cards} filter={filter} />
      ) : (
        <GalleryGrid cards={cards} filter={filter} />
      )}
    </div>
  );
};
