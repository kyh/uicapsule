"use client";

import { useIndexedTags } from "#/lib/search/use-indexed-tags.ts";

import { closedSearch, reduceSearch } from "./search-state.ts";
import { useReducer, useMemo, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { z } from "zod";
import Image from "next/image";
import Link from "next/link";
import {
  BoxIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImagePlusIcon,
  PipetteIcon,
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
import { discoveryGroups, elementSlugs, tagLabel } from "#/lib/content/content-categories.ts";
import type { SearchEntry, SearchMenu } from "#/lib/content/content-data.ts";

const pageSize = 12;

const swatches = [
  "#171717",
  "#909090",
  "#ffffff",
  "#ee4545",
  "#f58d30",
  "#f5d642",
  "#4cba66",
  "#11b9c5",
  "#3478f6",
  "#9756db",
  "#f668ad",
];

const chip =
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition hover:bg-muted focus-visible:ring-2 aria-pressed:bg-foreground aria-pressed:text-background";

const iconButton =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-within:ring-2 disabled:opacity-35";

const fetchResults = async (body: string, signal: AbortSignal, quick: boolean) => {
  const response = await fetch(quick ? "/api/search?quick" : "/api/search", {
    body,
    headers: { "Content-Type": "application/json" },
    method: "POST",
    signal,
  });

  if (!response.ok) {
    throw new Error("Search failed");
  }

  const entries = z
    .array(
      z.object({
        name: z.string(),
        slug: z.string(),
        tags: z.array(z.string()),
        colors: z.array(z.string()).optional(),
        preview: z.url().optional(),
      }),
    )
    .parse(await response.json());

  return { entries, refine: response.headers.get("X-Search-Refine") === "1" };
};

const useResults = (body: string) => {
  const [result, setResult] = useState<{
    body: string;
    entries: SearchEntry[];
    error?: boolean;
    pending: boolean;
  }>();

  useEffect(() => {
    const controller = new AbortController();

    const run = async () => {
      const { signal } = controller;
      const first = await fetchResults(body, signal, true).catch(() => null);

      if (signal.aborted) {
        return;
      }

      if (!first) {
        setResult({ body, entries: [], error: true, pending: false });

        return;
      }

      setResult({ body, entries: first.entries, pending: first.refine });

      if (first.refine) {
        const next = await fetchResults(body, signal, false).catch(() => first);

        if (!signal.aborted) {
          setResult({ body, entries: next.entries, pending: false });
        }
      }
    };

    const timer = setTimeout(() => {
      void run();
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body]);

  return result?.body === body ? result : undefined;
};

interface Refinements {
  tags: string[];
  colors: string[];
  toggleTag: (tag: string) => void;
  addColor: (color: string) => void;
  toggleColor: (color: string) => void;
}

const Palette = ({
  colors,
  options,
  toggleColor,
}: { options: string[] } & Pick<Refinements, "colors" | "toggleColor">) => (
  <div className="flex flex-wrap items-center gap-0.5">
    {options.map((color) => (
      <button
        key={color}
        type="button"
        aria-label={`Filter by ${color}`}
        title={color}
        aria-pressed={colors.includes(color)}
        onClick={() => {
          toggleColor(color);
        }}
        className="group grid size-6 place-items-center rounded-full focus-visible:ring-2"
      >
        <span
          className="size-4 rounded-full border border-black/10 transition-transform group-aria-pressed:ring-1 group-aria-pressed:ring-foreground group-aria-pressed:ring-offset-2 group-hover:scale-115"
          style={{ backgroundColor: color }}
        />
      </button>
    ))}
  </div>
);

const Filters = ({
  tagCounts,
  filters,
}: {
  tagCounts: SearchMenu["tagCounts"];
  filters: Refinements;
}) => (
  <div className="space-y-5 p-4">
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Palette</legend>
      <div className="flex flex-wrap items-center gap-1">
        <Palette {...filters} options={swatches} />
        <label className={cn(iconButton, "relative border")}>
          <PipetteIcon className="size-4" />
          <input
            type="color"
            aria-label="Custom color"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            ref={(input) => {
              const controller = new AbortController();

              if (input) {
                input.addEventListener(
                  "change",
                  () => {
                    filters.addColor(input.value);
                  },
                  { signal: controller.signal },
                );
              }

              return () => {
                controller.abort();
              };
            }}
          />
        </label>
      </div>
    </fieldset>
    {discoveryGroups.map((group) => (
      <fieldset key={group.label}>
        <legend className="mb-2 text-sm font-medium">{group.label}</legend>
        <div className="flex flex-wrap gap-1.5">
          {group.options
            .filter((option) => Boolean(tagCounts[option.slug]))
            .map(({ slug, name }) => (
              <button
                type="button"
                key={slug}
                aria-pressed={filters.tags.includes(slug)}
                className={chip}
                onClick={() => {
                  filters.toggleTag(slug);
                }}
              >
                {name}
                <span className="text-[10px] tabular-nums opacity-60">{tagCounts[slug]}</span>
              </button>
            ))}
        </div>
      </fieldset>
    ))}
  </div>
);

const ResultCard = ({
  entry,
  filters,
  close,
}: {
  entry: SearchEntry;
  filters: Refinements;
  close: () => void;
}) => (
  <article className="min-w-0">
    <Link
      data-result
      href={`/ui/${entry.slug}`}
      onNavigate={close}
      className="group block rounded-lg focus-visible:ring-2"
    >
      <div className="bg-muted relative grid aspect-[4/3] place-items-center overflow-hidden rounded-lg border">
        {entry.preview === undefined ? (
          <BoxIcon className="text-muted-foreground size-6" />
        ) : (
          <Image
            alt=""
            src={entry.preview}
            fill
            unoptimized
            className="object-cover motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-105"
          />
        )}
      </div>
      <h3 className="mt-2 truncate text-sm font-medium">{entry.name}</h3>
    </Link>
    <div className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-2 text-xs">
      {entry.tags.slice(0, 3).map((tag) => (
        <button
          type="button"
          key={tag}
          className="hover:text-foreground hover:underline aria-pressed:underline"
          aria-pressed={filters.tags.includes(tag)}
          onClick={() => {
            filters.toggleTag(tag);
          }}
        >
          {tagLabel(tag)}
        </button>
      ))}
    </div>
    {entry.colors && <Palette {...filters} options={entry.colors} />}
  </article>
);

const toggle = (values: string[], value: string) =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

const useScreenshot = () => {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const reader = useRef<FileReader | null>(null);
  useEffect(() => () => reader.current?.abort(), []);

  const choose = (file?: File) => {
    reader.current?.abort();
    setError("");
    setImage("");

    if (!file) {
      return;
    }

    if (file.size > 1_000_000) {
      setError("Choose a PNG, JPEG or WebP under 1 MB.");

      return;
    }

    const next = new FileReader();
    reader.current = next;
    next.addEventListener("load", () => {
      setImage(z.string().parse(next.result));
    });
    next.addEventListener("error", () => {
      setError("Could not open this image.");
    });
    next.readAsDataURL(file);
  };

  return { choose, error, image };
};

const useFilters = () => {
  const [tags, setTags] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const screenshot = useScreenshot();

  const filters: Refinements = {
    addColor: (color) => {
      setOffset(0);
      setColors((current) => (current.includes(color) ? current : [...current, color].slice(-5)));
    },
    colors,
    tags,
    toggleColor: (color) => {
      setOffset(0);
      setColors((current) => toggle(current, color).slice(-5));
    },
    toggleTag: (tag) => {
      setOffset(0);
      setTags((current) =>
        elementSlugs.has(tag) && !current.includes(tag)
          ? [...current.filter((t) => !elementSlugs.has(t)), tag]
          : toggle(current, tag),
      );
    },
  };

  const choose = (file?: File) => {
    setOffset(0);
    screenshot.choose(file);
  };

  const update = (text: string) => {
    setOffset(0);
    setQuery(text);
  };

  const reset = () => {
    setColors([]);
    setTags([]);
    update("");
    choose();
  };

  const body = JSON.stringify({
    colors,
    image: screenshot.image || undefined,
    limit: pageSize + 1,
    offset,
    query: query.trim(),
    tags,
  });

  return {
    body,
    choose,
    error: screenshot.error,
    filters,
    image: screenshot.image,
    offset,
    query,
    reset,
    setOffset,
    update,
  };
};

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
          <Filters filters={filters} tagCounts={tagCounts} />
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
              <ResultCard key={entry.slug} entry={entry} filters={filters} close={close} />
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
