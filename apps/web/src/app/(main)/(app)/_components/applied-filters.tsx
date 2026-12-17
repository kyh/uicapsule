"use client";

import { ImageIcon, XIcon } from "lucide-react";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { ButtonGroup } from "@repo/ui/components/button-group";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";

import { requestSearch } from "#/components/search-request.ts";
import { tagLabel } from "#/lib/content/content-categories.ts";
import { filterColumn, withFilter } from "#/lib/content/gallery-filters.ts";
import type { GalleryFilter, GalleryFilterItem } from "#/lib/content/gallery-filters.ts";
import { FacetList, useGalleryNavigation } from "./filter-bar.tsx";
import type { Facet } from "./filter-bar.tsx";

const segment = buttonVariants({
  className: "pointer-events-none shrink-0 font-normal",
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

  return (
    <span className="max-w-48 truncate">
      {item.operator === "notInArray" ? `Not ${names}` : names}
    </span>
  );
};

const ValueSegment = ({
  item,
  filter,
  facet,
}: {
  item: GalleryFilterItem;
  filter: GalleryFilter;
  facet?: Facet;
}) => {
  if (!facet) {
    return (
      <Button variant="outline" size="sm" className="shrink-0" onClick={requestSearch}>
        <ValueLabel item={item} />
      </Button>
    );
  }

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="shrink-0" />}>
        <ValueLabel item={item} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-0 p-0">
        <FacetList facet={facet} filter={filter} operator={item.operator} query="" />
      </PopoverContent>
    </Popover>
  );
};

const AppliedFilter = ({
  item,
  filter,
  facet,
}: {
  item: GalleryFilterItem;
  filter: GalleryFilter;
  facet?: Facet;
}) => {
  const navigate = useGalleryNavigation();
  const column = filterColumn(item.id);

  if (!column) {
    return null;
  }

  return (
    <ButtonGroup className="shrink-0" aria-label={`${column.label} filter`}>
      <span className={segment}>{column.label}</span>
      <ValueSegment item={item} filter={filter} facet={facet} />
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Remove ${column.label} filter`}
        onClick={() => {
          navigate(withFilter(filter, item.id, []));
        }}
      >
        <XIcon />
      </Button>
    </ButtonGroup>
  );
};

/** The applied filters as chips, `field | value | ×`, after tablecn's filter list. */
export const AppliedFilters = ({ filter, facets }: { filter: GalleryFilter; facets: Facet[] }) =>
  filter.filters.map((item) => (
    <AppliedFilter
      key={item.filterId}
      item={item}
      filter={filter}
      facet={facets.find((facet) => facet.key === item.id)}
    />
  ));
