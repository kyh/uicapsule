"use client";

import { ImageIcon, SparklesIcon, XIcon } from "lucide-react";
import { Button, ButtonPrimitive, buttonVariants } from "@repo/ui/components/button";
import { cn } from "cn";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";

import { requestSearch } from "#/components/search-request.ts";
import { tagLabel } from "#/lib/content/content-categories.ts";
import { filterColumn, withFilter } from "#/lib/content/gallery-filters.ts";
import type { GalleryFilter, GalleryFilterItem } from "#/lib/content/gallery-filters.ts";
import { FacetList, useGalleryNavigation } from "./filter-bar.tsx";
import type { Facet } from "./filter-bar.tsx";

const chipClassname = buttonVariants({
  className: "shrink-0 gap-0 p-0",
  size: "sm",
  variant: "outline",
});

const valuesOf = (item: GalleryFilterItem) =>
  Array.isArray(item.value) ? item.value : [item.value];

const AiMark = () => (
  <>
    <SparklesIcon aria-hidden="true" className="size-3.5 shrink-0" />
    <span className="sr-only">AI search</span>
  </>
);

const ValueLabel = ({ item, ai }: { item: GalleryFilterItem; ai: boolean }) => {
  const values = valuesOf(item);

  if (item.id === "q") {
    return (
      <>
        {ai && <AiMark />}
        <span className="cap-center max-w-40 truncate">“{values[0]}”</span>
      </>
    );
  }

  if (item.id === "image") {
    return (
      <>
        {ai ? <AiMark /> : <ImageIcon data-icon="inline-start" />}
        <span className="cap-center">Screenshot</span>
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
  "flex h-full min-w-0 items-center gap-1.5 rounded-l-md pr-1 pl-2.5 outline-none focus-visible:underline";

const ChipLabel = ({
  item,
  label,
  ai,
}: {
  item: GalleryFilterItem;
  label: string;
  ai: boolean;
}) => (
  <>
    <span className="text-muted-foreground">{label}</span>
    <span className="bg-border mx-0.5 h-4 w-px shrink-0" aria-hidden="true" />
    <ValueLabel item={item} ai={ai} />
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
      <ButtonPrimitive className={triggerClassname} onClick={requestSearch}>
        <ChipLabel item={item} label={label} ai={filter.mode === "ai"} />
      </ButtonPrimitive>
    );
  }

  return (
    <Popover>
      <PopoverTrigger aria-label={`Change ${label} filter`} className={triggerClassname}>
        <ChipLabel item={item} label={label} ai={filter.mode === "ai"} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <FacetList facet={facet} filter={filter} operator={item.operator} query="" />
      </PopoverContent>
    </Popover>
  );
};

const AppliedFilter = ({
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
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Remove ${column.label} filter`}
        className="text-muted-foreground mr-0.5"
        onClick={() => {
          navigate(withFilter(filter, item.id, []));
        }}
      >
        <XIcon />
      </Button>
    </fieldset>
  );
};

/** Every applied filter as a chip. */
export const AppliedFilters = ({ filter, facets }: { filter: GalleryFilter; facets: Facet[] }) =>
  filter.filters.map((item) => (
    <AppliedFilter
      key={item.filterId}
      item={item}
      filter={filter}
      facet={facets.find((facet) => facet.key === item.id)}
    />
  ));
