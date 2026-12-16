import { PipetteIcon } from "lucide-react";
import { buttonVariants } from "@repo/ui/components/button";
import { Toggle } from "@repo/ui/components/toggle";

import { discoveryGroups } from "#/lib/content/content-categories.ts";
import type { SearchMenu } from "#/lib/content/content-data.ts";
import type { Refinements } from "#/lib/search/use-search.ts";

import { SearchPalette } from "./search-palette.tsx";
import { chip } from "./search-styles.ts";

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

export const SearchFilters = ({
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
        <SearchPalette {...filters} options={swatches} />
        <label
          className={buttonVariants({
            className: "relative border",
            size: "icon-sm",
            variant: "ghost",
          })}
        >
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
              <Toggle
                key={slug}
                pressed={filters.tags.includes(slug)}
                className={chip}
                onPressedChange={() => {
                  filters.toggleTag(slug);
                }}
              >
                {name}
                <span className="text-[10px] tabular-nums opacity-60">{tagCounts[slug]}</span>
              </Toggle>
            ))}
        </div>
      </fieldset>
    ))}
  </div>
);
