"use client";

import { useIndexedTags } from "#/lib/search/use-indexed-tags.ts";
import { pageSize, useFilters, useResults } from "#/lib/search/use-search.ts";

import { onSearchFiltersRequest } from "./search-request.ts";
import { closedSearch, reduceSearch } from "./search-state.ts";
import { SearchFilters } from "./search-filters.tsx";
import { SearchResultCard } from "./search-result-card.tsx";
import { chip } from "./search-styles.ts";
import { useReducer, useMemo, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ImagePlusIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/dialog";
import { Badge } from "@repo/ui/components/badge";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { cn } from "cn";
import { tagLabel } from "#/lib/content/content-categories.ts";
import type { SearchMenu } from "#/lib/content/content-data.ts";

const wantsDrawer = () => window.matchMedia("(max-width: 767px)").matches;

const searchTitle = "Explore components";
const searchDescription = "Search by text or screenshot and combine tags and colors.";

const SearchPanel = ({
  menu,
  close,
  dismiss,
  filtersFirst,
}: {
  menu: SearchMenu;
  close: () => void;
  dismiss?: ReactNode;
  filtersFirst: boolean;
}) => {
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
  const [expanded, setExpanded] = useState(filtersFirst);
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
      <div className="flex min-h-14 items-center gap-1 border-b px-4 md:pr-3">
        <SearchIcon className="text-muted-foreground mr-1 size-4 shrink-0" />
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
        <label
          className={buttonVariants({ className: "relative", size: "icon-sm", variant: "ghost" })}
          title="Search by screenshot"
        >
          <ImagePlusIcon />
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
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Filters"
          aria-expanded={expanded}
          className="md:hidden"
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          <SlidersHorizontalIcon />
        </Button>
        {dismiss}
      </div>
      {error && (
        <p role="alert" className="text-destructive px-4 py-2 text-xs">
          {error}
        </p>
      )}
      {!browsing && (
        <div className="flex max-h-28 flex-wrap items-center gap-1.5 overflow-y-auto border-b px-4 py-2">
          {image && (
            <Badge
              variant="outline"
              className={chip}
              render={
                <button
                  type="button"
                  aria-label="Remove the screenshot"
                  onClick={() => {
                    choose();
                  }}
                />
              }
            >
              Screenshot
              <XIcon />
            </Badge>
          )}
          {filters.colors.map((color) => (
            <Badge
              key={color}
              variant="outline"
              className={chip}
              render={
                <button
                  type="button"
                  aria-label={`Remove ${color}`}
                  onClick={() => {
                    filters.toggleColor(color);
                  }}
                />
              }
            >
              <span className="size-3 rounded-full border" style={{ backgroundColor: color }} />
              {color}
              <XIcon />
            </Badge>
          ))}
          {filters.tags.map((tag) => (
            <Badge
              key={tag}
              variant="outline"
              className={chip}
              render={
                <button
                  type="button"
                  aria-label={`Remove ${tagLabel(tag)}`}
                  onClick={() => {
                    filters.toggleTag(tag);
                  }}
                />
              }
            >
              {tagLabel(tag)}
              <XIcon />
            </Badge>
          ))}
          <Button
            variant="ghost"
            size="xs"
            className="text-muted-foreground ml-auto font-normal"
            onClick={reset}
          >
            Clear all
          </Button>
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
          <Button
            className="sticky bottom-3 mx-auto mb-3 flex px-5 md:hidden"
            onClick={() => {
              setExpanded(false);
            }}
          >
            Show results
          </Button>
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
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Previous page"
                disabled={!offset}
                onClick={() => {
                  setOffset(offset - pageSize);
                }}
              >
                <ChevronLeftIcon />
              </Button>
              <span>{offset / pageSize + 1}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Next page"
                disabled={entries.length <= pageSize}
                onClick={() => {
                  setOffset(offset + pageSize);
                }}
              >
                <ChevronRightIcon />
              </Button>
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

  const close = () => {
    dispatch({ type: "close" });
  };

  const setOpen = (value: boolean) => {
    dispatch(value ? { drawer: wantsDrawer(), type: "open" } : { type: "close" });
  };

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        dispatch({ drawer: wantsDrawer(), type: "toggle" });
      }
    };

    document.addEventListener("keydown", down);

    const stopFilters = onSearchFiltersRequest(() => {
      dispatch({ drawer: wantsDrawer(), type: "filter" });
    });

    return () => {
      document.removeEventListener("keydown", down);
      stopFilters();
    };
  }, []);

  return (
    <>
      <Button
        variant="ghost"
        aria-expanded={open}
        className="bg-muted hover:bg-muted group h-9 w-full justify-start gap-1.5 px-3 font-normal sm:w-75 active:not-aria-[haspopup]:scale-100"
        onClick={() => {
          setOpen(true);
        }}
      >
        <SearchIcon className="text-muted-foreground group-hover:text-primary transition-colors" />
        <span className="text-muted-foreground group-hover:text-primary transition-colors">
          Search
        </span>
        <kbd className="text-muted-foreground ml-auto font-sans text-xs">⌘K</kbd>
      </Button>
      <Drawer open={open && state.drawer} onOpenChange={setOpen}>
        <DrawerContent className="data-[swipe-direction=down]:h-[88dvh] data-[swipe-direction=down]:max-h-[88dvh]">
          <DrawerHeader className="sr-only">
            <DrawerTitle>{searchTitle}</DrawerTitle>
            <DrawerDescription>{searchDescription}</DrawerDescription>
          </DrawerHeader>
          <div className="mt-2 flex min-h-0 flex-1 flex-col">
            {state.status === "open" && state.drawer && (
              <SearchPanel menu={searchEntries} filtersFirst={state.filters} close={close} />
            )}
          </div>
        </DrawerContent>
      </Drawer>
      <Dialog open={open && !state.drawer} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="flex h-[min(84dvh,740px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{searchTitle}</DialogTitle>
            <DialogDescription>{searchDescription}</DialogDescription>
          </DialogHeader>
          {state.status === "open" && !state.drawer && (
            <SearchPanel
              menu={searchEntries}
              filtersFirst={state.filters}
              close={close}
              dismiss={
                <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={close}>
                  <XIcon />
                </Button>
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
