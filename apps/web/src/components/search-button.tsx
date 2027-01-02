"use client";

import { useIndexedTags } from "#/lib/search/use-indexed-tags.ts";
import { useFilters } from "#/lib/search/use-search.ts";
import type { Refinements } from "#/lib/search/use-search.ts";

import { currentSearch, useApplySearch } from "./apply-search.ts";
import { RemovableChip } from "./removable-chip.tsx";
import { ScreenshotButton } from "./screenshot-button.tsx";
import { onSearchRequest } from "./search-request.ts";
import { closedSearch, reduceSearch } from "./search-state.ts";
import { SearchFilters } from "./search-filters.tsx";
import { useReducer, useMemo, useEffect } from "react";
import { SearchIcon, SparklesIcon } from "lucide-react";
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
import { Button } from "@repo/ui/components/button";
import { BareInput } from "@repo/ui/components/input";
import { Kbd } from "@repo/ui/components/kbd";
import { tagLabel } from "@repo/contract/reference/shared-tags";
import type { SearchMode } from "#/lib/references/gallery-filters.ts";
import type { SearchMenu } from "#/lib/references/component-data.ts";

const wantsDrawer = () => window.matchMedia("(max-width: 767px)").matches;

const searchTitle = "Search components";

const searchDescription =
  "Type, add a screenshot, or pick tags and colors, then apply to the gallery. Once you type, AI Search has a model read your words and any screenshot, then rerank the matches. Apply searches without it.";

const Selection = ({
  image,
  filters,
  removeImage,
  reset,
}: {
  image: string;
  filters: Refinements;
  removeImage: () => void;
  reset: () => void;
}) => (
  <div className="flex -mt-1 max-h-28 shrink-0 flex-wrap items-center gap-1.5 overflow-y-auto px-4 pt-1 pb-3 md:px-6">
    {image && (
      <RemovableChip label="the screenshot" onRemove={removeImage}>
        Screenshot
      </RemovableChip>
    )}
    {filters.colors.map((color) => (
      <RemovableChip
        key={color}
        label={color}
        onRemove={() => {
          filters.toggleColor(color);
        }}
      >
        <span className="size-3 rounded-full border" style={{ backgroundColor: color }} />
        {color}
      </RemovableChip>
    ))}
    {filters.tags.map((tag) => (
      <RemovableChip
        key={tag}
        label={tagLabel(tag)}
        onRemove={() => {
          filters.toggleTag(tag);
        }}
      >
        {tagLabel(tag)}
      </RemovableChip>
    ))}
    <Button variant="quiet" size="xs" className="ml-auto" onClick={reset}>
      Clear all
    </Button>
  </div>
);

const SearchPanel = ({ menu, close }: { menu: SearchMenu; close: () => void }) => {
  const applySearch = useApplySearch();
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

  const starting = useMemo(() => currentSearch(), []);
  const { filters, query, update, reset, choose, image, error, reading } = useFilters(starting);
  const empty = !image && !filters.tags.length && !filters.colors.length;

  const typed = query.trim() !== "";

  const apply = (mode: SearchMode) => {
    if (reading) {
      return;
    }

    applySearch({ colors: filters.colors, image, mode, query, tags: filters.tags });
    close();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 shrink-0 items-center gap-1.5 px-4 md:h-20 md:px-6">
        <SearchIcon className="text-muted-foreground mr-1 size-5 shrink-0 md:hidden" />
        <BareInput
          variant="search"
          autoFocus
          aria-label="Search components"
          type="search"
          enterKeyHint="search"
          value={query}
          maxLength={400}
          onChange={(event) => {
            update(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              apply(typed ? "ai" : "standard");
            }
          }}
          placeholder="Search components…"
          className="h-full flex-1"
        />
        <ScreenshotButton label="Search by screenshot" onChoose={choose} />
      </div>
      {error && (
        <p role="alert" className="text-destructive px-4 pb-3 text-xs md:px-6">
          {error}
        </p>
      )}
      {!empty && (
        <Selection
          image={image}
          filters={filters}
          reset={reset}
          removeImage={() => {
            choose();
          }}
        />
      )}
      <SearchFilters filters={filters} tagCounts={tagCounts} />
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3 md:px-6">
        <Button
          variant={typed ? "outline" : "default"}
          className="max-md:flex-1"
          disabled={reading}
          onClick={() => {
            apply("standard");
          }}
        >
          Apply
        </Button>
        {typed && (
          <Button
            className="max-md:flex-1"
            disabled={reading}
            title="A model reads your words and any screenshot, then reranks the matches"
            onClick={() => {
              apply("ai");
            }}
          >
            <SparklesIcon data-icon="inline-start" aria-hidden="true" />
            AI Search
          </Button>
        )}
      </div>
    </div>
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

    const stopRequests = onSearchRequest(() => {
      dispatch({ drawer: wantsDrawer(), type: "open" });
    });

    return () => {
      document.removeEventListener("keydown", down);
      stopRequests();
    };
  }, []);

  return (
    <>
      <Button
        variant="field"
        size="pill"
        aria-expanded={open}
        className="group w-full justify-start sm:w-75"
        onClick={() => {
          setOpen(true);
        }}
      >
        <SearchIcon
          data-icon="inline-start"
          className="text-muted-foreground group-hover:text-primary transition-colors"
        />
        <span className="cap-center text-muted-foreground group-hover:text-primary transition-colors">
          Search
        </span>
        <Kbd variant="plain" className="ml-auto max-sm:hidden">
          ⌘K
        </Kbd>
      </Button>
      <Drawer open={open && state.drawer} onOpenChange={setOpen}>
        <DrawerContent className="data-[swipe-direction=down]:h-[88dvh] data-[swipe-direction=down]:max-h-[88dvh]">
          <DrawerHeader className="sr-only">
            <DrawerTitle>{searchTitle}</DrawerTitle>
            <DrawerDescription>{searchDescription}</DrawerDescription>
          </DrawerHeader>
          <div className="mt-2 flex min-h-0 flex-1 flex-col">
            <SearchPanel menu={searchEntries} close={close} />
          </div>
        </DrawerContent>
      </Drawer>
      <Dialog open={open && !state.drawer} onOpenChange={setOpen}>
        <DialogContent
          flush
          showCloseButton={false}
          className="flex h-[min(84dvh,720px)] flex-col overflow-hidden sm:max-w-4xl"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{searchTitle}</DialogTitle>
            <DialogDescription>{searchDescription}</DialogDescription>
          </DialogHeader>
          <SearchPanel menu={searchEntries} close={close} />
        </DialogContent>
      </Dialog>
    </>
  );
};
