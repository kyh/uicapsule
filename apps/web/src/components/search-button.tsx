"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { BoxIcon, LayoutGridIcon, PaletteIcon, SearchIcon, TrendingUpIcon } from "lucide-react";
import { Command, CommandInputBare, CommandItem, CommandList } from "@repo/ui/components/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/dialog";
import { cn } from "cn";
import { contentElements, contentStyles, tagLabel } from "#/lib/content/content-categories.ts";
import type { ContentFilter } from "#/lib/content/content-categories.ts";
import type { SearchEntry } from "#/lib/content/content-data.ts";

import { closedSearch, reduceSearch } from "./search-state.ts";
import type { SearchView } from "./search-state.ts";

const SEARCH_RESULT_LIMIT = 12;
const TRENDING_LIMIT = 8;

type SearchKind = "component" | "element" | "style";

interface SearchSuggestion {
  value: string;
  href: string;
  label: string;
  sublabel: string;
  kind: SearchKind;
}

type FacetKind = Exclude<SearchKind, "component">;

const facetDefinitions: {
  kind: FacetKind;
  label: string;
  param: string;
  options: ContentFilter[];
  icon: typeof SearchIcon;
}[] = [
  {
    icon: LayoutGridIcon,
    kind: "element",
    label: "Components",
    options: contentElements,
    param: "element",
  },
  { icon: PaletteIcon, kind: "style", label: "Styles", options: contentStyles, param: "style" },
];

const searchKindIcon = {
  component: BoxIcon,
  element: LayoutGridIcon,
  style: PaletteIcon,
} satisfies Record<SearchKind, typeof SearchIcon>;

const searchKindLabel = {
  component: "Component",
  element: "Components",
  style: "Style",
} satisfies Record<SearchKind, string>;

const componentCountLabel = (count: number) => `${count} component${count === 1 ? "" : "s"}`;

const AnimateHeight = ({ children }: { children: ReactNode }) => (
  <motion.div
    layout
    initial={false}
    transition={{ bounce: 0, type: "spring", visualDuration: 0.25 }}
    className="overflow-hidden"
  >
    <motion.div layout="position">{children}</motion.div>
  </motion.div>
);

export const SearchButton = ({ searchEntries }: { searchEntries: SearchEntry[] }) => {
  const router = useRouter();
  const [search, dispatch] = useReducer(reduceSearch, closedSearch);
  const searchOpen = search.status === "open";
  const query = search.status === "open" ? search.query : "";
  const activeView = search.status === "open" ? search.view : "trending";

  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    for (const entry of searchEntries) {
      for (const tag of entry.tags) {
        counts[tag] = (counts[tag] ?? 0) + 1;
      }
    }

    return counts;
  }, [searchEntries]);

  const trending = useMemo(() => searchEntries.slice(0, TRENDING_LIMIT), [searchEntries]);

  const changeSearchOpen = useCallback((open: boolean) => {
    dispatch({ type: open ? "open" : "close" });
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        dispatch({ type: "toggle" });
      }
    };

    document.addEventListener("keydown", down);

    return () => {
      document.removeEventListener("keydown", down);
    };
  }, []);

  const facetSuggestions = useMemo(
    () =>
      facetDefinitions.map((facet) => ({
        icon: facet.icon,
        kind: facet.kind,
        label: facet.label,
        suggestions: facet.options
          .map((option) => ({
            count: tagCounts[option.slug] ?? 0,
            name: option.name,
            slug: option.slug,
          }))
          .filter((option) => option.count > 0)
          .toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name))
          .map<SearchSuggestion>((option) => ({
            href: `/?${facet.param}=${option.slug}`,
            kind: facet.kind,
            label: option.name,
            sublabel: componentCountLabel(option.count),
            value: `${facet.kind}:${option.slug}`,
          })),
      })),
    [tagCounts],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const hasQuery = normalizedQuery.length > 0;

  const componentMatches = useMemo(() => {
    if (!hasQuery) {
      return [];
    }

    return searchEntries
      .filter((entry) => {
        const haystacks = [entry.name, entry.description, ...entry.tags];

        return haystacks.some((field) => field.toLowerCase().includes(normalizedQuery));
      })
      .slice(0, SEARCH_RESULT_LIMIT);
  }, [hasQuery, normalizedQuery, searchEntries]);

  const facetMatches = useMemo(() => {
    if (!hasQuery) {
      return [];
    }

    return facetSuggestions.flatMap((facet) =>
      facet.suggestions
        .filter(
          (suggestion) =>
            suggestion.label.toLowerCase().includes(normalizedQuery) ||
            suggestion.value.includes(normalizedQuery),
        )
        .map<SearchSuggestion>((suggestion) => ({
          href: suggestion.href,
          kind: suggestion.kind,
          label: suggestion.label,
          sublabel: searchKindLabel[suggestion.kind],
          value: suggestion.value,
        })),
    );
  }, [facetSuggestions, hasQuery, normalizedQuery]);

  const selectedByPointer = useRef(false);

  const handleSelect = useCallback(
    (href: string) => {
      if (selectedByPointer.current) {
        selectedByPointer.current = false;

        return;
      }

      changeSearchOpen(false);
      router.push(href);
    },
    [changeSearchOpen, router],
  );

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    selectedByPointer.current = true;

    if (!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      changeSearchOpen(false);
    }
  };

  const trendingSuggestions: SearchSuggestion[] = trending.map((entry) => ({
    href: `/ui/${entry.slug}`,
    kind: "component",
    label: entry.name,
    sublabel: entry.tags.slice(0, 2).map(tagLabel).join(", ") || "Component",
    value: `trending:${entry.slug}`,
  }));

  const querySuggestions: SearchSuggestion[] = [
    ...componentMatches.map<SearchSuggestion>((entry) => ({
      href: `/ui/${entry.slug}`,
      kind: "component",
      label: entry.name,
      sublabel: "Component",
      value: `component:${entry.slug}`,
    })),
    ...facetMatches,
  ];

  const browseViews: { id: SearchView; label: string; icon: typeof SearchIcon }[] = [
    { icon: TrendingUpIcon, id: "trending", label: "Trending" },
    ...facetSuggestions.map((facet) => ({ icon: facet.icon, id: facet.kind, label: facet.label })),
  ];

  const suggestionsFor = (kind: FacetKind) =>
    facetSuggestions.find((facet) => facet.kind === kind)?.suggestions ?? [];

  const viewSuggestions = {
    element: suggestionsFor("element"),
    style: suggestionsFor("style"),
    trending: trendingSuggestions,
  } satisfies Record<SearchView, SearchSuggestion[]>;

  const renderSuggestion = (suggestion: SearchSuggestion) => {
    const Icon = searchKindIcon[suggestion.kind];

    return (
      <CommandItem
        key={suggestion.value}
        value={suggestion.value}
        asChild
        className="px-2.5 py-2"
        onSelect={() => {
          handleSelect(suggestion.href);
        }}
      >
        <Link href={suggestion.href} onClick={handleLinkClick}>
          <span className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-md">
            <Icon className="text-muted-foreground size-4.5" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{suggestion.label}</span>
            <span className="text-muted-foreground truncate text-xs">{suggestion.sublabel}</span>
          </span>
        </Link>
      </CommandItem>
    );
  };

  return (
    <>
      <button
        type="button"
        aria-expanded={searchOpen}
        className="border-input bg-background group flex h-9 w-full rounded-full sm:w-75 border px-3 py-2 shadow-xs transition"
        onClick={() => {
          changeSearchOpen(true);
        }}
      >
        <span className="flex grow items-center gap-1">
          <SearchIcon
            className="text-muted-foreground group-hover:text-primary size-4 transition-colors"
            aria-hidden="true"
          />
          <span className="text-muted-foreground group-hover:text-primary text-sm transition-colors">
            Search
          </span>
        </span>
        <kbd className="bg-background text-muted-foreground inline-flex h-full items-center rounded border px-1 font-sans text-xs">
          ⌘K
        </kbd>
      </button>
      <Dialog open={searchOpen} onOpenChange={changeSearchOpen}>
        <DialogContent
          showCloseButton={false}
          className="top-[10vh] translate-y-0 gap-0 overflow-hidden rounded-md p-0 ring-0 sm:max-w-2xl"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Search</DialogTitle>
            <DialogDescription>Search components, sources and styles</DialogDescription>
          </DialogHeader>
          <Command shouldFilter={false} className="h-auto rounded-md! p-0">
            <div className="flex h-14 shrink-0 items-center gap-3 px-5">
              <SearchIcon className="text-muted-foreground size-4.5 shrink-0" aria-hidden="true" />
              <CommandInputBare
                autoFocus
                value={query}
                onValueChange={(value) => {
                  dispatch({ query: value, type: "type" });
                }}
                placeholder="Components, sources, styles or keywords..."
                className="h-full text-base"
              />
            </div>
            <AnimateHeight>
              {hasQuery ? (
                <CommandList className="max-h-[min(55vh,440px)] overflow-y-auto px-3 pb-3">
                  {querySuggestions.map(renderSuggestion)}
                  {querySuggestions.length === 0 && (
                    <div className="text-muted-foreground flex items-center justify-center px-4 py-12 text-sm">
                      No results found.
                    </div>
                  )}
                </CommandList>
              ) : (
                <div className="flex min-h-0 flex-col md:flex-row">
                  <div className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden">
                    {browseViews.map((view) => (
                      <button
                        key={view.id}
                        type="button"
                        aria-pressed={activeView === view.id}
                        className={cn(
                          "flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition",
                          activeView === view.id ? "bg-muted" : "hover:bg-muted/50",
                        )}
                        onClick={() => {
                          dispatch({ type: "browse", view: view.id });
                        }}
                      >
                        <view.icon className="text-muted-foreground size-3.5" aria-hidden="true" />
                        {view.label}
                      </button>
                    ))}
                  </div>
                  <div className="hidden w-48 shrink-0 flex-col gap-1 p-3 pt-0 md:flex">
                    {browseViews.map((view) => (
                      <button
                        key={view.id}
                        type="button"
                        aria-pressed={activeView === view.id}
                        className={cn(
                          "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-medium transition",
                          activeView === view.id ? "bg-muted" : "hover:bg-muted/50",
                        )}
                        onClick={() => {
                          dispatch({ type: "browse", view: view.id });
                        }}
                      >
                        <view.icon className="text-muted-foreground size-4" aria-hidden="true" />
                        {view.label}
                      </button>
                    ))}
                  </div>
                  <CommandList className="max-h-[min(55vh,440px)] flex-1 overflow-y-auto px-3 pb-3 md:pl-0">
                    {viewSuggestions[activeView].map(renderSuggestion)}
                  </CommandList>
                </div>
              )}
            </AnimateHeight>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
};
