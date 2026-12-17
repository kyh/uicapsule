"use client";

import { ImageIcon, ListFilterIcon, XIcon } from "lucide-react";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { ButtonGroup } from "@repo/ui/components/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/components/popover";

import { requestSearch } from "#/components/search-request.ts";
import { tagLabel } from "#/lib/content/content-categories.ts";
import { filterColumn, withFilter, withoutFilters } from "#/lib/content/gallery-filters.ts";
import type {
  FilterColumn,
  GalleryFilter,
  GalleryFilterItem,
} from "#/lib/content/gallery-filters.ts";
import { FacetList, useGalleryNavigation } from "./filter-bar.tsx";
import type { Facet } from "./filter-bar.tsx";

const segment = buttonVariants({
  className: "pointer-events-none shrink-0 font-normal",
  size: "sm",
  variant: "outline",
});

const muted = "text-muted-foreground font-normal";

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

  return (
    <span className="max-w-48 truncate">
      {values.length > 2 ? `${values.length} selected` : values.map(tagLabel).join(", ")}
    </span>
  );
};

const OperatorSegment = ({
  column,
  item,
  filter,
}: {
  column: FilterColumn;
  item: GalleryFilterItem;
  filter: GalleryFilter;
}) => {
  const navigate = useGalleryNavigation();
  const current = column.operators.find((option) => option.value === item.operator);

  if (column.operators.length < 2) {
    return <span className={`${segment} ${muted}`}>{current?.label}</span>;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" size="sm" className={`shrink-0 ${muted}`} />}
      >
        {current?.label}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto">
        <DropdownMenuRadioGroup
          value={item.operator}
          onValueChange={(value) => {
            const operator = column.operators.find((option) => option.value === value);

            if (operator) {
              navigate(withFilter(filter, item.id, valuesOf(item), operator.value));
            }
          }}
        >
          {column.operators.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} closeOnClick>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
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
      <OperatorSegment column={column} item={item} filter={filter} />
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

/** The applied filters as chips, `field | operator | value | ×`, after tablecn's filter list, then clear-all and the button that adds filters. */
export const AppliedFilters = ({ filter, facets }: { filter: GalleryFilter; facets: Facet[] }) => {
  const navigate = useGalleryNavigation();

  return (
    <>
      {filter.filters.map((item) => (
        <AppliedFilter
          key={item.filterId}
          item={item}
          filter={filter}
          facet={facets.find((facet) => facet.key === item.id)}
        />
      ))}
      {filter.filters.length > 0 && (
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Clear all filters"
          onClick={() => {
            navigate(withoutFilters(filter));
          }}
        >
          <XIcon />
        </Button>
      )}
      <Button variant="outline" size="sm" className="shrink-0" onClick={requestSearch}>
        <ListFilterIcon data-icon="inline-start" />
        Filter
      </Button>
    </>
  );
};
