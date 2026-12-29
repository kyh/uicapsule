"use client";

import { Suspense, useMemo, useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { useIndexedTags } from "#/lib/search/use-indexed-tags.ts";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import { SlidersHorizontalIcon } from "lucide-react";
import { requestSearch } from "#/components/search-request.ts";

import { discoveryGroups } from "#/lib/content/content-categories.ts";
import type { ContentFilter, DiscoveryKey } from "#/lib/content/content-categories.ts";
import {
  galleryParams,
  isSearching,
  parseGalleryFilter,
  searchOf,
} from "#/lib/content/gallery-filters.ts";
import type { GalleryFilter } from "#/lib/content/gallery-filters.ts";
import { useSearchRanking } from "#/lib/search/use-search.ts";
import { AppliedFilters } from "./applied-filters.tsx";
import { countFilters, DEFAULT_GALLERY_FILTER, filterGallery } from "#/lib/content/gallery.ts";
import type { GalleryCard } from "#/lib/content/gallery.ts";
import { ContentPreview } from "./content-preview.tsx";
import { FilterBar } from "./filter-bar.tsx";
import type { Facet } from "./filter-bar.tsx";

const gridClassname =
  "hatch isolate grid gap-px *:shadow-[0_0_0_1px_var(--rule)] md:h-auto md:grid-cols-10 md:grid-rows-2 md:*:col-span-2 md:[&>*:nth-child(10n+1)]:col-span-4 md:[&>*:nth-child(10n+1)]:row-span-2 md:[&>*:nth-child(10n+1)]:h-auto";

const chipsClassname =
  "flex min-w-0 flex-1 items-center gap-2 max-md:-my-2.5 max-md:-ml-4 max-md:overflow-x-auto max-md:py-2.5 max-md:pr-8 max-md:pl-4 max-md:[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] max-md:[scrollbar-width:none] md:flex-wrap";

const pinnedFacets = new Set<DiscoveryKey>(["element", "style"]);

const withCounts = (options: ContentFilter[], counts: Record<string, number>) =>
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

const sameFilter = (a: GalleryFilter, b: GalleryFilter) =>
  galleryParams(a).toString() === galleryParams(b).toString();

const UrlFilter = ({ onChange }: { onChange: Dispatch<SetStateAction<GalleryFilter>> }) => {
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  useEffect(() => {
    const params = new URLSearchParams(query);
    const next = parseGalleryFilter((key) => params.get(key));
    onChange((current) => (sameFilter(current, next) ? current : next));
  }, [query, onChange]);

  return null;
};

const noMatches = "No content found with the selected filters.";

const rankingMessage = (ranking?: { pending: boolean; error: boolean; missing: boolean }) => {
  if (!ranking || ranking.pending) {
    return "Searching…";
  }

  if (ranking.missing) {
    return "That screenshot is no longer in this tab. Search with it again.";
  }

  return ranking.error ? "Search is unavailable right now." : noMatches;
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
      <div className={visible.length === 0 ? undefined : gridClassname} aria-busy={pending}>
        {visible.length === 0 ? (
          <div className="bg-background text-muted-foreground flex min-h-[calc(100dvh-(--spacing(48)))] items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <h1>{empty}</h1>
              {!pending && (
                <Button variant="outline" render={<Link href="/" />} nativeButton={false}>
                  Reset Filters
                </Button>
              )}
            </div>
          </div>
        ) : (
          visible.map((card, index) => (
            <ContentPreview
              key={card.slug}
              slug={card.slug}
              name={card.name}
              index={index}
              tags={card.tags}
              isNew={card.isNew}
              cover={card.cover}
            />
          ))
        )}
      </div>
    </>
  );
};

const RankedGrid = ({ cards, filter }: { cards: GalleryCard[]; filter: GalleryFilter }) => {
  const ranking = useSearchRanking(searchOf(filter));
  const bySlug = useMemo(() => new Map(cards.map((card) => [card.slug, card])), [cards]);

  const ranked = (ranking?.slugs ?? []).flatMap((slug) => {
    const card = bySlug.get(slug);

    return card ? [card] : [];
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
    <main>
      <Suspense>
        <UrlFilter onChange={setFilter} />
      </Suspense>
      {isSearching(filter) ? (
        <RankedGrid cards={cards} filter={filter} />
      ) : (
        <GalleryGrid cards={cards} filter={filter} />
      )}
    </main>
  );
};
