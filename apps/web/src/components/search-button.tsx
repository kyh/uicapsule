"use client";

import { useIndexedTags } from "#/lib/search/use-indexed-tags.ts";
import { readScreenshot, storeScreenshot, useFilters } from "#/lib/search/use-search.ts";
import type { Refinements } from "#/lib/search/use-search.ts";

import { onSearchRequest } from "./search-request.ts";
import { closedSearch, reduceSearch } from "./search-state.ts";
import { SearchFilters } from "./search-filters.tsx";
import { chip } from "./search-styles.ts";
import { useReducer, useMemo, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ImagePlusIcon, SearchIcon, SparklesIcon, XIcon } from "lucide-react";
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
import { Toggle } from "@repo/ui/components/toggle";
import { tagLabel } from "#/lib/content/content-categories.ts";
import {
  galleryParams,
  includedTags,
  parseGalleryFilter,
  searchOf,
  withSearch,
} from "#/lib/content/gallery-filters.ts";
import type { SearchMenu } from "#/lib/content/content-data.ts";

const wantsDrawer = () => window.matchMedia("(max-width: 767px)").matches;

const searchTitle = "Search components";

const searchDescription =
  "Type, add a screenshot, or pick tags and colors, then apply to the gallery. Turn on AI search to have a model read your words or screenshot and rerank the matches.";

const homeFilter = () => {
  const params = new URLSearchParams(
    window.location.pathname === "/" ? window.location.search : "",
  );

  return parseGalleryFilter((key) => params.get(key));
};

const startingSearch = () => {
  const filter = homeFilter();
  const search = searchOf(filter);

  return {
    colors: search.colors,
    image: readScreenshot(search.image),
    mode: search.mode,
    query: search.query,
    tags: includedTags(filter),
  };
};

const RemovableChip = ({
  label,
  onRemove,
  children,
}: {
  label: string;
  onRemove: () => void;
  children: ReactNode;
}) => (
  <Badge
    variant="outline"
    className={chip}
    render={<button type="button" aria-label={`Remove ${label}`} onClick={onRemove} />}
  >
    {children}
    <XIcon />
  </Badge>
);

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
  <div className="flex max-h-28 shrink-0 flex-wrap items-center gap-1.5 overflow-y-auto px-4 pb-3 md:px-6">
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
    <Button
      variant="ghost"
      size="xs"
      className="text-muted-foreground ml-auto font-normal"
      onClick={reset}
    >
      Clear all
    </Button>
  </div>
);

const SearchPanel = ({ menu, close }: { menu: SearchMenu; close: () => void }) => {
  const router = useRouter();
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

  const starting = useMemo(() => startingSearch(), []);
  const { filters, query, update, reset, choose, image, error, reading } = useFilters(starting);
  const [ai, setAi] = useState(starting.mode === "ai");
  const empty = !image && !filters.tags.length && !filters.colors.length;

  const apply = () => {
    if (reading) {
      return;
    }

    const next = withSearch(homeFilter(), {
      colors: filters.colors,
      image: storeScreenshot(image),
      mode: ai ? "ai" : "standard",
      query: query.trim(),
      tags: filters.tags,
    });

    const search = galleryParams(next).toString();
    router.push(search ? `/?${search}` : "/");
    close();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 shrink-0 items-center gap-1.5 px-4 md:h-20 md:px-6">
        <SearchIcon className="text-muted-foreground mr-1 size-5 shrink-0 md:hidden" />
        <input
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
              apply();
            }
          }}
          placeholder={ai ? "Describe what you’re looking for…" : "Search components…"}
          className="placeholder:text-muted-foreground/70 h-full min-w-0 flex-1 bg-transparent text-base outline-none md:text-xl [&::-webkit-search-cancel-button]:hidden"
        />
        <Toggle
          pressed={ai}
          onPressedChange={setAi}
          title="AI search: a model reads your words or screenshot and reranks the matches"
          className="text-muted-foreground hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-sm sm:px-3 font-medium transition-colors focus-visible:ring-2"
        >
          <SparklesIcon className="size-4" aria-hidden="true" />
          <span className="max-sm:sr-only">AI search</span>
        </Toggle>
        <label
          className={buttonVariants({
            className: "text-muted-foreground hover:text-foreground relative rounded-full",
            size: "icon",
            variant: "ghost",
          })}
          title="Search by screenshot"
        >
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
      <div className="flex shrink-0 items-center justify-end gap-3 border-t px-4 py-3 md:px-6">
        <span className="text-muted-foreground text-xs max-md:hidden">
          <kbd className="font-sans">↵</kbd> to apply
        </span>
        <Button className="max-md:w-full" disabled={reading} onClick={apply}>
          Apply
        </Button>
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
              <SearchPanel menu={searchEntries} close={close} />
            )}
          </div>
        </DrawerContent>
      </Drawer>
      <Dialog open={open && !state.drawer} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="flex h-[min(84dvh,720px)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-4xl"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{searchTitle}</DialogTitle>
            <DialogDescription>{searchDescription}</DialogDescription>
          </DialogHeader>
          {state.status === "open" && !state.drawer && (
            <SearchPanel menu={searchEntries} close={close} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
