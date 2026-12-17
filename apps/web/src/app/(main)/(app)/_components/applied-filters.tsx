"use client";

import { ArrowRightIcon, ImageIcon, XIcon } from "lucide-react";
import { buttonVariants } from "@repo/ui/components/button";
import { cn } from "cn";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";

import { requestSearch } from "#/components/search-request.ts";
import { tagLabel } from "#/lib/content/content-categories.ts";
import { filterColumn, withFilter } from "#/lib/content/gallery-filters.ts";
import type { GalleryFilter, GalleryFilterItem } from "#/lib/content/gallery-filters.ts";
import { FacetList, useGalleryNavigation } from "./filter-bar.tsx";
import type { Facet } from "./filter-bar.tsx";

const chipClassname = buttonVariants({
  className: "shrink-0 gap-0 p-0 font-normal",
  size: "sm",
  variant: "outline",
});

const valuesOf = (item: GalleryFilterItem) =>
  Array.isArray(item.value) ? item.value : [item.value];

const ValueLabel = ({ item }: { item: GalleryFilterItem }) => {
  const values = valuesOf(item);

  if (item.id === "q") {
    return <span className="max-w-40 truncate">“{values[0]}”</span>;
  }

  if (item.id === "image") {
    return (
      <>
        <ImageIcon data-icon="inline-start" />
        Screenshot
      </>
    );
  }

  if (item.id === "color") {
    return (
      <span className="flex items-center -space-x-1">
        {values.map((value) => (
          <span
            key={value}
            title={`#${value}`}
            className="ring-background size-3.5 rounded-full border ring-2"
            style={{ backgroundColor: `#${value}` }}
          />
        ))}
      </span>
    );
  }

  const names = values.length > 2 ? `${values.length} selected` : values.map(tagLabel).join(", ");

  return <span className="max-w-48 truncate">{names}</span>;
};

const triggerClassname =
  "flex h-full min-w-0 items-center gap-1.5 rounded-l-full pr-1 pl-3 outline-none focus-visible:underline";

const ChipLabel = ({ item, label }: { item: GalleryFilterItem; label: string }) => (
  <>
    <span className="text-muted-foreground">{label}</span>
    <ArrowRightIcon className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
    <ValueLabel item={item} />
  </>
);

const ChipTrigger = ({
  item,
  label,
  filter,
  facet,
}: {
  item: GalleryFilterItem;
  label: string;
  filter: GalleryFilter;
  facet?: Facet;
}) => {
  if (!facet) {
    return (
      <button type="button" className={triggerClassname} onClick={requestSearch}>
        <ChipLabel item={item} label={label} />
      </button>
    );
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Change ${label} filter`}
            className={triggerClassname}
          />
        }
      >
        <ChipLabel item={item} label={label} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-0 p-0">
        <FacetList facet={facet} filter={filter} operator={item.operator} query="" />
      </PopoverContent>
    </Popover>
  );
};

/** One applied filter as a single pill, `Field → value ×`. The operator stays in the URL for agents and is not shown. */
export const AppliedFilter = ({
  item,
  filter,
  facet,
  className,
}: {
  item: GalleryFilterItem;
  filter: GalleryFilter;
  facet?: Facet;
  className?: string;
}) => {
  const navigate = useGalleryNavigation();
  const column = filterColumn(item.id);

  if (!column) {
    return null;
  }

  return (
    <fieldset
      aria-label={`${column.label} filter`}
      className={cn(chipClassname, "m-0 min-w-0", className)}
    >
      <ChipTrigger item={item} label={column.label} filter={filter} facet={facet} />
      <button
        type="button"
        aria-label={`Remove ${column.label} filter`}
        className="text-muted-foreground hover:bg-muted hover:text-foreground mr-1 flex size-6 shrink-0 items-center justify-center rounded-full"
        onClick={() => {
          navigate(withFilter(filter, item.id, []));
        }}
      >
        <XIcon className="size-3.5" />
      </button>
    </fieldset>
  );
};

/** Every applied filter as a chip. Chips in `inline` stand in for their pill on desktop, so they hide here from `md` up. */
export const AppliedFilters = ({
  filter,
  facets,
  inline,
}: {
  filter: GalleryFilter;
  facets: Facet[];
  inline: ReadonlySet<string>;
}) =>
  filter.filters.map((item) => (
    <AppliedFilter
      key={item.filterId}
      item={item}
      filter={filter}
      facet={facets.find((facet) => facet.key === item.id)}
      className={inline.has(item.id) ? "md:hidden" : undefined}
    />
  ));
