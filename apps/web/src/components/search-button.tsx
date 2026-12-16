"use client";

import { useIndexedTags } from "#/lib/search/use-indexed-tags.ts";
import { pageSize, useFilters, useResults } from "#/lib/search/use-search.ts";

import { closedSearch, reduceSearch } from "./search-state.ts";
import { SearchFilters } from "./search-filters.tsx";
import { SearchResultCard } from "./search-result-card.tsx";
import { chip, iconButton } from "./search-styles.ts";
import { useReducer, useMemo, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ImagePlusIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/dialog";
import { cn } from "cn";
import { tagLabel } from "#/lib/content/content-categories.ts";
import type { SearchMenu } from "#/lib/content/content-data.ts";

const SearchPanel = ({ menu, close }: { menu: SearchMenu; close: () => void }) => {
  const extras = useIndexedTags();

  const tagCounts = useMemo(() => {
    const counts = { ...menu.tagCounts };

    for (const tags of Object.values(extras)) {
      for (const tag of tags) {
        counts[tag] = (counts[tag] ?? 0) + 1;
      }
    }

    return counts;
  }, [menu.tagCounts, extras]);

  const { body, filters, query, update, reset, offset, setOffset, choose, image, error } =
    useFilters();

  const result = useResults(body);
  const [expanded, setExpanded] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const browsing = !query && !image && !filters.tags.length && !filters.colors.length;
  const entries = result?.entries ?? (browsing && offset === 0 ? menu.trending : []);

  const handleKeys = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }

    const top = grid.current?.querySelector<HTMLAnchorElement>("a[data-result]");

    if (event.key === "Enter") {
      top?.click();
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      top?.focus();
    }
  };

  return (
    <>
      <div className="flex min-h-14 items-center gap-2 border-b px-4 pr-14">
        <SearchIcon className="text-muted-foreground size-5 shrink-0" />
        <input
          autoFocus
          aria-label="Search components"
          type="search"
          value={query}
          maxLength={400}
          onChange={(event) => {
            update(event.target.value);
          }}
          onKeyDown={handleKeys}
          placeholder="Search by look, motion or function…"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
        <label className={cn(iconButton, "relative")} title="Search by screenshot">
          <ImagePlusIcon className="size-5" />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Search by screenshot"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        <button
          type="button"
          aria-label="Filters"
          aria-expanded={expanded}
          className={cn(iconButton, "md:hidden")}
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          <SlidersHorizontalIcon className="size-4" />
        </button>
      </div>
      {error && (
        <p role="alert" className="text-destructive px-4 py-2 text-xs">
          {error}
        </p>
      )}
      {!browsing && (
        <div className="flex max-h-28 flex-wrap items-center gap-1.5 overflow-y-auto border-b px-4 py-2">
          {image && (
            <button
              type="button"
              className={chip}
              onClick={() => {
                choose();
              }}
            >
              Screenshot
              <XIcon className="size-3" />
            </button>
          )}
          {filters.colors.map((color) => (
            <button
              key={color}
              type="button"
              className={chip}
              onClick={() => {
                filters.toggleColor(color);
              }}
            >
              <span className="size-3 rounded-full border" style={{ backgroundColor: color }} />
              {color}
              <XIcon className="size-3" />
            </button>
          ))}
          {filters.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={chip}
              onClick={() => {
                filters.toggleTag(tag);
              }}
            >
              {tagLabel(tag)}
              <XIcon className="size-3" />
            </button>
          ))}
          <button
            className="text-muted-foreground hover:text-foreground ml-auto text-xs"
            type="button"
            onClick={reset}
          >
            Clear all
          </button>
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <aside
          className={cn(
            "w-full overflow-y-auto border-r md:block md:w-64 md:shrink-0",
            !expanded && "hidden",
          )}
        >
          <SearchFilters filters={filters} tagCounts={tagCounts} />
          <button
            type="button"
            className="bg-foreground text-background sticky bottom-3 mx-auto mb-3 block rounded-full px-5 py-2 text-sm md:hidden"
            onClick={() => {
              setExpanded(false);
            }}
          >
            Show results
          </button>
        </aside>
        <section
          className={cn("min-w-0 flex-1 overflow-y-auto p-4 md:block", expanded && "hidden")}
          key={body}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-medium" aria-live="polite">
              {browsing ? "Recently added" : "Results"}
            </h2>
            <div className="text-muted-foreground flex items-center gap-1 text-xs">
              {(!result || result.pending) && <output>Searching…</output>}
              <button
                type="button"
                aria-label="Previous page"
                disabled={!offset}
                className={iconButton}
                onClick={() => {
                  setOffset(offset - pageSize);
                }}
              >
                <ChevronLeftIcon className="size-4" />
              </button>
              <span>{offset / pageSize + 1}</span>
              <button
                type="button"
                aria-label="Next page"
                disabled={entries.length <= pageSize}
                className={iconButton}
                onClick={() => {
                  setOffset(offset + pageSize);
                }}
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
          </div>
          <div ref={grid} className="grid grid-cols-2 gap-x-3 gap-y-5 lg:grid-cols-3">
            {entries.slice(0, pageSize).map((entry) => (
              <SearchResultCard key={entry.slug} entry={entry} filters={filters} close={close} />
            ))}
          </div>
          {result && !result.pending && !entries.length && (
            <output className="text-muted-foreground block py-12 text-center text-sm">
              {result.error === true
                ? "Search unavailable. Check your image or try again."
                : "No matches. Try removing a filter."}
            </output>
          )}
        </section>
      </div>
    </>
  );
};

export const SearchButton = ({ searchEntries }: { searchEntries: SearchMenu }) => {
  const [state, dispatch] = useReducer(reduceSearch, closedSearch);
  const open = state.status === "open";

  const setOpen = (value: boolean) => {
    dispatch({ type: value ? "open" : "close" });
  };

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        dispatch({ type: "toggle" });
      }
    };

    document.addEventListener("keydown", down);

    return () => {
      document.removeEventListener("keydown", down);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        className="border-input bg-muted flex h-9 w-full items-center gap-2 rounded-full border px-3 shadow-xs transition"
        onClick={() => {
          setOpen(true);
        }}
      >
        <SearchIcon className="text-muted-foreground size-4" />
        <span className="text-muted-foreground text-sm">Search</span>
        <kbd className="bg-background text-muted-foreground ml-auto rounded border px-1 font-sans text-xs">
          ⌘K
        </kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[min(84dvh,740px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Explore components</DialogTitle>
            <DialogDescription>
              Search by text or screenshot and combine tags and colors.
            </DialogDescription>
          </DialogHeader>
          {open && (
            <SearchPanel
              menu={searchEntries}
              close={() => {
                setOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
