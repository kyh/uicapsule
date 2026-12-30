"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowUpIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Textarea } from "@repo/ui/components/textarea";

import { currentSearch, useApplySearch } from "#/components/apply-search.ts";
import { RemovableChip } from "#/components/removable-chip.tsx";
import { ScreenshotButton } from "#/components/screenshot-button.tsx";
import { searchOf } from "#/lib/content/gallery-filters.ts";
import { DEFAULT_GALLERY_FILTER } from "#/lib/content/gallery.ts";
import { noop } from "#/lib/noop.ts";
import { readScreenshot, useFilters } from "#/lib/search/use-search.ts";
import { HeroExamples } from "./hero-examples.tsx";
import { UrlFilter } from "./url-filter.tsx";

const HEADER_PX = 64;

const useScrolledAway = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);

  useEffect(() => {
    if (ref.current === null) {
      return noop;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setAway(entries.at(-1)?.isIntersecting === false);
      },
      { rootMargin: `-${HEADER_PX}px 0px 0px` },
    );

    observer.observe(ref.current);

    return () => {
      observer.disconnect();
    };
  }, []);

  return { away, ref };
};

const glows = ["rose", "violet", "sky", "amber", "teal"];

const PromptBox = ({
  applied,
  playing,
}: {
  applied: { image: string; query: string };
  playing: boolean;
}) => {
  const applySearch = useApplySearch();
  const [focused, setFocused] = useState(false);

  const { choose, error, image, query, reading, update } = useFilters({
    colors: [],
    image: readScreenshot(applied.image),
    query: applied.query,
    tags: [],
  });

  const typed = query.trim() !== "";
  const blank = !typed && !image && !applied.query && !applied.image;

  const submit = () => {
    if (!reading && !blank) {
      applySearch({ ...currentSearch(), image, mode: typed ? "ai" : "standard", query });
    }
  };

  return (
    <form
      className="bg-card dark:bg-muted has-[textarea:focus-visible]:ring-ring/50 relative flex flex-col rounded-3xl text-left shadow-(--surface-outline) transition-shadow has-[textarea:focus-visible]:ring-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {image && (
        <div className="px-4 pt-4">
          <RemovableChip
            label="the screenshot"
            onRemove={() => {
              choose();
            }}
          >
            <span
              className="size-4 rounded-xs bg-cover bg-center"
              style={{ backgroundImage: `url("${image}")` }}
            />
            Screenshot
          </RemovableChip>
        </div>
      )}
      <div className="relative">
        {query === "" && <HeroExamples playing={playing && !focused} />}
        <Textarea
          variant="prompt"
          aria-label="Describe a component"
          className="max-h-48 min-h-19"
          enterKeyHint="search"
          maxLength={400}
          rows={2}
          value={query}
          onBlur={() => {
            setFocused(false);
          }}
          onChange={(event) => {
            update(event.target.value);
          }}
          onFocus={() => {
            setFocused(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
      </div>
      {error && (
        <p role="alert" className="text-destructive px-4 pb-1 text-xs">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between px-3 pb-3">
        <ScreenshotButton round label="Add a screenshot" onChoose={choose} />
        <Button
          type="submit"
          variant={blank ? "secondary" : "default"}
          size="icon-round"
          aria-label="Find with AI"
          disabled={blank || reading}
        >
          <ArrowUpIcon aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
};

/** The hero's prompt box: words, a screenshot or both, run as an AI search on the gallery below. The header's own search stays hidden until this one scrolls away. */
export const HeroSearch = ({ playing }: { playing: boolean }) => {
  const [filter, setFilter] = useState(DEFAULT_GALLERY_FILTER);
  const { image, query } = searchOf(filter);
  const { away, ref } = useScrolledAway();

  return (
    <div
      ref={ref}
      data-away={away ? "" : undefined}
      className="hero-search relative isolate mt-10 w-full max-w-120"
    >
      <Suspense>
        <UrlFilter onChange={setFilter} />
      </Suspense>
      <div aria-hidden="true" className="hero-glow">
        {glows.map((glow) => (
          <span key={glow} data-glow={glow} />
        ))}
      </div>
      <PromptBox key={`${image} ${query}`} applied={{ image, query }} playing={playing} />
    </div>
  );
};
