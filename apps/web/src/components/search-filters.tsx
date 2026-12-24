import { memo, useRef, useState } from "react";
import {
  BrushIcon,
  CodeIcon,
  HashIcon,
  LayersIcon,
  LayoutGridIcon,
  MonitorSmartphoneIcon,
  PaletteIcon,
  PipetteIcon,
  PointerIcon,
  PuzzleIcon,
  WavesIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Toggle } from "@repo/ui/components/toggle";
import { cn } from "cn";

import { discoveryGroups } from "#/lib/content/content-categories.ts";
import type { ContentFilter, DiscoveryKey } from "#/lib/content/content-categories.ts";
import type { SearchMenu } from "#/lib/content/content-data.ts";
import type { Refinements } from "#/lib/search/use-search.ts";

import { SearchPalette } from "./search-palette.tsx";
import { pill } from "./search-styles.ts";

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

type SectionKey = DiscoveryKey | "color";

const icons = {
  color: PaletteIcon,
  element: LayoutGridIcon,
  interaction: PointerIcon,
  material: LayersIcon,
  motion: WavesIcon,
  pattern: PuzzleIcon,
  platform: MonitorSmartphoneIcon,
  style: BrushIcon,
  technique: CodeIcon,
  topic: HashIcon,
} satisfies Record<SectionKey, LucideIcon>;

const order: SectionKey[] = [
  "element",
  "pattern",
  "style",
  "color",
  "topic",
  "interaction",
  "motion",
  "material",
  "platform",
  "technique",
];

const labels = new Map<SectionKey, string>([
  ["color", "Colors"],
  ...discoveryGroups.map<[SectionKey, string]>(({ key, label }) => [key, label]),
]);

const sectionId = (key: SectionKey) => `search-section-${key}`;

const ColorPicker = ({ filters }: { filters: Refinements }) => (
  <div className="flex flex-wrap items-center gap-2">
    <SearchPalette {...filters} options={swatches} />
    <label
      className="bg-muted hover:bg-accent focus-within:ring-ring relative grid size-9 place-items-center rounded-full transition-colors focus-within:ring-2"
      title="Custom color"
    >
      <PipetteIcon className="size-4" aria-hidden="true" />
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
);

const SearchFiltersBase = ({
  tagCounts,
  filters,
}: {
  tagCounts: SearchMenu["tagCounts"];
  filters: Refinements;
}) => {
  const pane = useRef<HTMLDivElement>(null);

  const sections = order.flatMap<{ key: SectionKey; options: ContentFilter[] }>((key) => {
    if (key === "color") {
      return [{ key, options: [] }];
    }

    const options = (discoveryGroups.find((group) => group.key === key)?.options ?? []).filter(
      (option) => Boolean(tagCounts[option.slug]),
    );

    return options.length ? [{ key, options }] : [];
  });

  const [active, setActive] = useState<SectionKey>(sections[0]?.key ?? "color");

  const follow = () => {
    const root = pane.current;

    if (!root) {
      return;
    }

    const top = root.getBoundingClientRect().top + 24;
    const atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 2;

    const current = atEnd
      ? sections.at(-1)
      : sections.findLast(
          ({ key }) =>
            (document.querySelector(`#${sectionId(key)}`)?.getBoundingClientRect().top ?? 0) <= top,
        );

    if (current) {
      setActive(current.key);
    }
  };

  const jump = (key: SectionKey) => {
    setActive(key);

    document.querySelector(`#${sectionId(key)}`)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <nav
        aria-label="Filter groups"
        className="flex shrink-0 gap-1 overflow-x-auto px-4 pb-3 [scrollbar-width:none] md:w-56 md:flex-col md:overflow-y-auto md:px-3 md:pb-3"
      >
        {sections.map(({ key }) => {
          const Icon = icons[key];

          return (
            <button
              key={key}
              type="button"
              aria-current={active === key ? "true" : undefined}
              className={cn(
                "text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 md:gap-3 md:rounded-lg md:py-2.5 md:text-[15px]",
                "aria-[current]:bg-muted aria-[current]:text-foreground",
              )}
              onClick={() => {
                jump(key);
              }}
            >
              <Icon className="size-4 md:size-[18px]" aria-hidden="true" />
              {labels.get(key)}
            </button>
          );
        })}
      </nav>
      <div
        ref={pane}
        onScroll={follow}
        className="min-h-0 flex-1 scroll-pt-1 space-y-7 overflow-y-auto px-4 pb-6 md:pr-6 md:pl-3"
      >
        {sections.map(({ key, options }) => (
          <section key={key} id={sectionId(key)} aria-labelledby={`${sectionId(key)}-label`}>
            <h3
              id={`${sectionId(key)}-label`}
              className="text-muted-foreground mb-3 text-sm font-medium"
            >
              {labels.get(key)}
            </h3>
            {key === "color" ? (
              <ColorPicker filters={filters} />
            ) : (
              <div className="flex flex-wrap gap-2">
                {options.map(({ slug, name }) => (
                  <Toggle
                    key={slug}
                    pressed={filters.tags.includes(slug)}
                    className={pill}
                    onPressedChange={() => {
                      filters.toggleTag(slug);
                    }}
                  >
                    {name}
                    <span className="text-xs tabular-nums opacity-50">{tagCounts[slug]}</span>
                  </Toggle>
                ))}
              </div>
            )}
          </section>
        ))}
        <div aria-hidden="true" className="h-[40%]" />
      </div>
    </div>
  );
};

/**
 * The search panel's body, laid out like a command menu: a list of sections on the left that
 * scrolls the right-hand pane to each one and follows it as the pane scrolls. On phones the list
 * becomes a row of pills above the pane.
 */
export const SearchFilters = memo(SearchFiltersBase);
