import { discoveryGroups } from "@repo/contract/reference/shared-tags";
import type { DiscoveryKey } from "@repo/contract/reference/shared-tags";

const FILTER_OPERATORS = {
  iLike: "ilike",
  inArray: "in",
  notInArray: "not.in",
} as const;

export type FilterOperator = keyof typeof FILTER_OPERATORS;

type FilterVariant = "text" | "select";

export type FilterColumnId = "q" | "color" | "image" | DiscoveryKey;

interface FilterOperatorOption {
  label: string;
  value: FilterOperator;
}

/** One applied filter, shaped like tablecn's ColumnFilterItem: a column, how it compares, and the value. */
export interface GalleryFilterItem {
  id: FilterColumnId;
  variant: FilterVariant;
  operator: FilterOperator;
  value: string | string[];
  filterId: string;
}

type GalleryView = "recent" | "recommended";

/** How words and screenshots are ranked: embedding search, or agent search (a language model reads the query and reranks; metered per client). */
export type SearchMode = "standard" | "ai";

export interface GalleryFilter {
  filters: GalleryFilterItem[];
  view: GalleryView;
  mode: SearchMode;
}

/** A filterable column: its label, variant, the operators it offers (first is the plain one, written without a prefix) and how a raw value is cleaned. */
export interface FilterColumn {
  id: FilterColumnId;
  label: string;
  variant: FilterVariant;
  operators: FilterOperatorOption[];
  clean: (values: string[]) => string[];
}

const HEX = /^[0-9a-f]{6}$/u;
const SCREENSHOT_ID = /^[a-z0-9]{1,16}$/u;

const SELECT_OPERATORS = [
  { label: "has any of", value: "inArray" },
  { label: "has none of", value: "notInArray" },
] satisfies FilterOperatorOption[];

const unique = (values: string[]) => [...new Set(values)];

const filterColumns = [
  {
    clean: (values) => unique(values.map((value) => value.trim().slice(0, 400))).slice(0, 1),
    id: "q",
    label: "Search",
    operators: [{ label: "matches", value: "iLike" }],
    variant: "text",
  },
  {
    clean: (values) =>
      unique(values.map((value) => value.toLowerCase()).filter((value) => HEX.test(value))).slice(
        0,
        5,
      ),
    id: "color",
    label: "Colors",
    operators: [{ label: "has any of", value: "inArray" }],
    variant: "select",
  },
  {
    clean: (values) => values.filter((value) => SCREENSHOT_ID.test(value)).slice(0, 1),
    id: "image",
    label: "Screenshot",
    operators: [{ label: "looks like", value: "iLike" }],
    variant: "text",
  },
  ...discoveryGroups.map(
    ({ key, label, slugs }) =>
      ({
        clean: (values) =>
          unique(values.map((value) => value.toLowerCase()))
            .filter((value) => slugs.has(value))
            .toSorted(),
        id: key,
        label,
        operators: SELECT_OPERATORS,
        variant: "select",
      }) satisfies FilterColumn,
  ),
] satisfies FilterColumn[];

const columnById = new Map<FilterColumnId, FilterColumn>(
  filterColumns.map((column) => [column.id, column]),
);

export const filterColumn = (id: FilterColumnId) => columnById.get(id);

const SEARCH_COLUMNS = new Set<FilterColumnId>(["q", "color", "image"]);

const asList = (value: string | string[]) => (Array.isArray(value) ? value : [value]);

const itemFor = (column: FilterColumn, operator: FilterOperator, values: string[]) => {
  const cleaned = column.clean(values.filter((value) => value !== ""));

  if (!cleaned.length) {
    return null;
  }

  return {
    filterId: column.id,
    id: column.id,
    operator: column.operators.some((option) => option.value === operator)
      ? operator
      : (column.operators[0]?.value ?? "iLike"),
    value: column.variant === "select" ? cleaned : (cleaned[0] ?? ""),
    variant: column.variant,
  } satisfies GalleryFilterItem;
};

const splitOperator = (column: FilterColumn, param: string) => {
  const prefixed = column.operators
    .toSorted((a, b) => FILTER_OPERATORS[b.value].length - FILTER_OPERATORS[a.value].length)
    .find(({ value }) => param.toLowerCase().startsWith(`${FILTER_OPERATORS[value]}.`));

  return prefixed
    ? { operator: prefixed.value, raw: param.slice(FILTER_OPERATORS[prefixed.value].length + 1) }
    : { operator: column.operators[0]?.value ?? "iLike", raw: param };
};

const parseColumnFilter = (column: FilterColumn, param: string) => {
  const { operator, raw } = splitOperator(column, param.trim());

  return itemFor(
    column,
    operator,
    column.variant === "select" ? raw.split(",").map((value) => value.trim()) : [raw],
  );
};

const serializeColumnFilter = (item: GalleryFilterItem) => {
  const raw = asList(item.value).join(",");
  const plain = filterColumn(item.id)?.operators[0]?.value;

  return item.operator === plain ? raw : `${FILTER_OPERATORS[item.operator]}.${raw}`;
};

const LEGACY_TOPICS = new Set(["ios", "android", "drag"]);

export const parseGalleryFilter = (get: (key: string) => string | null | undefined) => {
  const legacy = (get("topic") ?? "")
    .toLowerCase()
    .split(",")
    .map((value) => value.trim())
    .filter((value) => LEGACY_TOPICS.has(value));

  const filters = filterColumns.flatMap((column) => {
    const parsed = parseColumnFilter(column, get(column.id) ?? "");

    const moved =
      legacy.length &&
      column.variant === "select" &&
      column.id !== "topic" &&
      column.id !== "color" &&
      parsed?.operator !== "notInArray"
        ? itemFor(column, "inArray", [...asList(parsed?.value ?? []), ...legacy])
        : parsed;

    return moved ? [moved] : [];
  });

  const filter: GalleryFilter = {
    filters,
    mode: get("mode") === "ai" ? "ai" : "standard",
    view: get("view") === "recommended" ? "recommended" : "recent",
  };

  return filter;
};

/** Search columns first, then the search mode (only while there are words or a screenshot to rank), then the sort, then the discovery groups, each in column order. */
export const galleryParams = (filter: GalleryFilter) => {
  const params = new URLSearchParams();

  for (const item of filter.filters) {
    if (SEARCH_COLUMNS.has(item.id)) {
      params.set(item.id, serializeColumnFilter(item));
    }
  }

  if (filter.mode === "ai" && (params.has("q") || params.has("image"))) {
    params.set("mode", "ai");
  }

  if (filter.view !== "recent") {
    params.set("view", filter.view);
  }

  for (const item of filter.filters) {
    if (!SEARCH_COLUMNS.has(item.id)) {
      params.set(item.id, serializeColumnFilter(item));
    }
  }

  return params;
};

const filterItem = (filter: GalleryFilter, id: FilterColumnId) =>
  filter.filters.find((item) => item.id === id);

export const filterValues = (
  filter: GalleryFilter,
  id: FilterColumnId,
  operator?: FilterOperator,
) => {
  const item = filterItem(filter, id);

  return item && (!operator || item.operator === operator) ? asList(item.value) : [];
};

/** The filter with one column set to `values`, keeping its operator unless one is given. Empty values remove the column. */
export const withFilter = (
  filter: GalleryFilter,
  id: FilterColumnId,
  values: string[],
  operator?: FilterOperator,
) => {
  const column = filterColumn(id);
  const current = filterItem(filter, id);
  const item = column ? itemFor(column, operator ?? current?.operator ?? "inArray", values) : null;
  const rest = filter.filters.filter((entry) => entry.id !== id);

  return {
    ...filter,
    filters: filterColumns.flatMap(({ id: columnId }) => {
      const entry = columnId === id ? item : rest.find((other) => other.id === columnId);

      return entry ? [entry] : [];
    }),
  } satisfies GalleryFilter;
};

export const isSearching = (filter: GalleryFilter) =>
  filter.filters.some((item) => SEARCH_COLUMNS.has(item.id));

/** What the search API needs from the applied filters. */
export const searchOf = (filter: GalleryFilter) => ({
  colors: filterValues(filter, "color").map((value) => `#${value}`),
  image: filterValues(filter, "image")[0] ?? "",
  mode: filter.mode,
  query: filterValues(filter, "q")[0] ?? "",
});

/** Tags the search panel shows as picked: every included discovery value. */
export const includedTags = (filter: GalleryFilter) =>
  filter.filters.flatMap((item) =>
    item.operator === "inArray" && !SEARCH_COLUMNS.has(item.id) ? asList(item.value) : [],
  );

const groupOf = new Map(
  discoveryGroups.flatMap(({ key, slugs }) =>
    [...slugs].map<[string, DiscoveryKey]>((slug) => [slug, key]),
  ),
);

/** Applies what the search panel holds: words, colors, a screenshot id, included tags and the search mode. Groups the panel left empty keep an exclusion. */
export const withSearch = (
  filter: GalleryFilter,
  search: {
    query: string;
    colors: string[];
    image: string;
    tags: readonly string[];
    mode: SearchMode;
  },
) => {
  const base = withFilter(
    withFilter(
      withFilter(filter, "q", [search.query]),
      "color",
      search.colors.map((color) => color.replace(/^#/u, "")),
    ),
    "image",
    [search.image],
  );

  let next: GalleryFilter = { ...base, mode: search.mode };

  for (const { key } of discoveryGroups) {
    const tags = search.tags.filter((tag) => groupOf.get(tag) === key);
    const excluded = filterItem(next, key)?.operator === "notInArray";

    if (tags.length || !excluded) {
      next = withFilter(next, key, tags, "inArray");
    }
  }

  return next;
};
