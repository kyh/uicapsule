"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowRightIcon, SearchIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { Button } from "@repo/ui/components/button";
import { Textarea } from "@repo/ui/components/textarea";

import { currentSearch, useApplySearch } from "#/components/apply-search.ts";
import { searchOf } from "#/lib/references/gallery-filters.ts";
import { DEFAULT_GALLERY_FILTER } from "#/lib/references/gallery.ts";
import { noop } from "#/lib/noop.ts";
import { HeroExamples, useExamples } from "./hero-examples.tsx";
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

const HeroBeam = dynamic(
  async () => {
    const mod = await import("./hero-beam.tsx");

    return mod.HeroBeam;
  },
  { ssr: false },
);

const PromptBox = ({ applied, playing }: { applied: string; playing: boolean }) => {
  const applySearch = useApplySearch();
  const [focused, setFocused] = useState(false);
  const [query, setQuery] = useState(applied);
  const box = useRef<HTMLTextAreaElement>(null);
  const { example, index } = useExamples(playing && !focused && query === "");

  const typed = query.trim() !== "";
  const blank = !typed && !applied;

  const submit = () => {
    if (!blank) {
      applySearch({ ...currentSearch(), mode: typed ? "ai" : "standard", query });
    }
  };

  const press = () => {
    if (query === "" && example) {
      applySearch({ ...currentSearch(), mode: "ai", query: example });
    } else if (blank) {
      box.current?.focus();
    } else {
      submit();
    }
  };

  return (
    <form
      className="bg-card dark:bg-muted has-[textarea:focus-visible]:ring-ring/50 relative isolate flex items-end rounded-3xl text-left shadow-(--surface-outline) transition-shadow has-[textarea:focus-visible]:ring-3"
      onSubmit={(event) => {
        event.preventDefault();
        press();
      }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-1">
        <HeroBeam playing={playing} />
      </span>
      <SearchIcon
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-3.5 left-3.5 size-5"
      />
      <div className="relative min-w-0 flex-1">
        {query === "" && <HeroExamples index={index} />}
        <Textarea
          ref={box}
          variant="prompt"
          aria-label="Describe a component"
          className="max-h-48"
          enterKeyHint="search"
          maxLength={400}
          rows={1}
          value={query}
          onBlur={() => {
            setFocused(false);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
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
      <Button
        type="submit"
        variant={typed ? "default" : "secondary"}
        size="icon-round"
        aria-label={query === "" && example ? "Try an example" : "Find with AI"}
        className="m-2"
      >
        <ArrowRightIcon aria-hidden="true" />
      </Button>
    </form>
  );
};

/** The hero's prompt box: words, run as an AI search on the gallery below. Its arrow runs the example on show while nothing is typed. The header's own search stays hidden until this one scrolls away. */
export const HeroSearch = ({ playing }: { playing: boolean }) => {
  const [filter, setFilter] = useState(DEFAULT_GALLERY_FILTER);
  const { query } = searchOf(filter);
  const { away, ref } = useScrolledAway();

  return (
    <div ref={ref} data-away={away ? "" : undefined} className="hero-search mt-10 w-full max-w-120">
      <Suspense>
        <UrlFilter onChange={setFilter} />
      </Suspense>
      <PromptBox key={query} applied={query} playing={playing} />
    </div>
  );
};
