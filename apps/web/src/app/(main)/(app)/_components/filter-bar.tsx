"use client";

import { useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Checkbox } from "@repo/ui/components/checkbox";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@repo/ui/components/drawer";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuPopup,
  NavigationMenuPortal,
  NavigationMenuPositioner,
  NavigationMenuTrigger,
  NavigationMenuViewport,
} from "@repo/ui/components/navigation-menu";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import { cn } from "cn";
import { ChevronDownIcon, SearchIcon } from "lucide-react";

import { galleryParams } from "#/lib/content/content-categories.ts";
import type { DiscoveryKey, GalleryFilter } from "#/lib/content/content-categories.ts";

interface FacetOption {
  name: string;
  slug: string;
  count?: number;
}

export interface Facet {
  key: "view" | DiscoveryKey;
  label: string;
  mode: "single" | "multi";
  searchable: boolean;
  trailing?: boolean;
  defaultOption?: { name: string };
  options: FacetOption[];
}

interface FacetProps {
  facet: Facet;
  selected: ReadonlySet<string>;
}

interface FacetRow {
  slug: string | null;
  name: string;
  count?: number;
}

const selectionFor = (filter: GalleryFilter, key: Facet["key"]) => {
  if (key !== "view") {
    return new Set(filter[key]);
  }

  return new Set(filter.view === "recent" ? [] : [filter.view]);
};

const triggerClassname = (highlighted: boolean) => cn("shrink-0", highlighted && "bg-muted");

const DEFAULT_ROW = "default";

const rowClassname =
  "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none select-none hover:bg-muted focus-visible:bg-muted data-[empty]:text-muted-foreground [&:hover_[data-slot=checkbox]]:border-muted-foreground/60 [&:hover_[data-slot=radio-group-item]]:border-muted-foreground/60";

const useFilterNavigation = (filter: GalleryFilter) => {
  const router = useRouter();
  const pathname = usePathname();

  const hrefWith = (mutate: (params: URLSearchParams) => void) => {
    const params = galleryParams(filter);
    mutate(params);
    const query = params.toString();

    return `${pathname}${query ? `?${query}` : ""}`;
  };

  return {
    navigate: (mutate: (params: URLSearchParams) => void) => {
      router.push(hrefWith(mutate), { scroll: false });
    },
  };
};

const FacetCount = ({ count }: { count?: number }) =>
  count === undefined ? null : (
    <span className="text-muted-foreground font-mono text-xs tabular-nums">{count}</span>
  );

const FacetRows = ({ empty, children }: { empty: boolean; children: React.ReactNode }) => (
  <div className="max-h-72 overflow-y-auto p-1">
    {empty ? <div className="py-6 text-center text-sm">No results found.</div> : children}
  </div>
);

interface FilterInputProps {
  value: string;
  onChange: (value: string) => void;
}

const FilterInput = ({ value, onChange }: FilterInputProps) => (
  <div className="border-border/60 flex h-9 shrink-0 items-center gap-2 border-b px-3">
    <SearchIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
    <input
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      placeholder="Filter..."
      aria-label="Filter options"
      className="placeholder:text-muted-foreground h-full w-full bg-transparent text-sm outline-none"
    />
  </div>
);

const FacetLabel = ({ facet, selected }: FacetProps) => {
  const names = facet.options
    .filter((option) => selected.has(option.slug))
    .map((option) => option.name);

  if (names.length === 1) {
    return (
      <>
        {names[0]} <ChevronDownIcon className="size-4" data-icon="inline-end" />
      </>
    );
  }

  return (
    <>
      {facet.label}{" "}
      {names.length > 1 ? (
        <Badge variant="secondary" className="text-current">
          {names.length}
        </Badge>
      ) : (
        <ChevronDownIcon className="size-4" data-icon="inline-end" />
      )}
    </>
  );
};

const rowsFor = (facet: Facet, query: string) => {
  const normalizedQuery = facet.searchable ? query.trim().toLowerCase() : "";

  const rows: FacetRow[] = [
    ...(facet.mode === "single" && facet.defaultOption
      ? [{ name: facet.defaultOption.name, slug: null }]
      : []),
    ...facet.options,
  ];

  return rows.filter((row) => row.name.toLowerCase().includes(normalizedQuery));
};

const FacetList = ({
  facet,
  filter,
  rows,
  onNavigate,
}: {
  facet: Facet;
  filter: GalleryFilter;
  rows: FacetRow[];
  onNavigate?: () => void;
}) => {
  const selected = selectionFor(filter, facet.key);
  const { navigate } = useFilterNavigation(filter);
  const [, startTransition] = useTransition();
  const [checked, setChecked] = useOptimistic(selected);

  if (facet.mode === "multi") {
    const toggle = (slug: string) => {
      const next = new Set(checked);

      if (next.has(slug)) {
        next.delete(slug);
      } else {
        next.add(slug);
      }

      startTransition(() => {
        setChecked(next);
        navigate((params) => {
          if (next.size > 0) {
            params.set(facet.key, [...next].toSorted().join(","));
          } else {
            params.delete(facet.key);
          }
        });
      });
    };

    return rows.map(({ slug, name, count }) =>
      slug === null ? null : (
        <label key={slug} className={rowClassname} data-empty={count === 0 || undefined}>
          <Checkbox
            disabled={count === 0 && !checked.has(slug)}
            checked={checked.has(slug)}
            onCheckedChange={() => {
              toggle(slug);
            }}
          />
          <span className="flex-1">{name}</span>
          <FacetCount count={count} />
        </label>
      ),
    );
  }

  const select = (slug: string | null) => {
    startTransition(() => {
      setChecked(new Set(slug === null ? [] : [slug]));
      navigate((params) => {
        if (slug === null) {
          params.delete(facet.key);
        } else {
          params.set(facet.key, slug);
        }
      });
    });
    onNavigate?.();
  };

  return (
    <RadioGroup
      aria-label={facet.label}
      value={[...checked][0] ?? DEFAULT_ROW}
      onValueChange={(value) => {
        select(value === DEFAULT_ROW ? null : value);
      }}
    >
      {rows.map((row) => (
        <label
          key={row.slug ?? DEFAULT_ROW}
          className={rowClassname}
          data-empty={row.count === 0 || undefined}
        >
          <RadioGroupItem value={row.slug ?? DEFAULT_ROW} />
          <span className="flex-1">{row.name}</span>
          <FacetCount count={row.count} />
        </label>
      ))}
    </RadioGroup>
  );
};

const FacetPanel = ({
  facets,
  filter,
  query,
  onNavigate,
}: {
  facets: Facet[];
  filter: GalleryFilter;
  query: string;
  onNavigate?: () => void;
}) => {
  const sections = facets.flatMap((facet) => {
    const rows = rowsFor(facet, query);

    return rows.length > 0 ? [{ facet, rows }] : [];
  });

  const [single] = facets;

  if (facets.length === 1 && single) {
    return (
      <FacetRows empty={sections.length === 0}>
        <FacetList
          facet={single}
          filter={filter}
          rows={rowsFor(single, query)}
          onNavigate={onNavigate}
        />
      </FacetRows>
    );
  }

  return (
    <FacetRows empty={sections.length === 0}>
      {sections.map(({ facet, rows }) => (
        <section key={facet.key} aria-label={facet.label} className="not-first:mt-2">
          <h3 className="text-muted-foreground px-2 pt-2 pb-1 font-mono text-[10px] tracking-[0.2em] uppercase">
            {facet.label}
          </h3>
          <FacetList facet={facet} filter={filter} rows={rows} onNavigate={onNavigate} />
        </section>
      ))}
    </FacetRows>
  );
};

const MORE = "more";

interface FilterMenu {
  key: Facet["key"] | typeof MORE;
  facets: Facet[];
}

const selectedCount = (menu: FilterMenu, filter: GalleryFilter) =>
  menu.facets.reduce((total, facet) => total + selectionFor(filter, facet.key).size, 0);

const MenuLabel = ({ menu, filter }: { menu: FilterMenu; filter: GalleryFilter }) => {
  const [single] = menu.facets;

  if (menu.facets.length === 1 && single) {
    return <FacetLabel facet={single} selected={selectionFor(filter, single.key)} />;
  }

  const count = selectedCount(menu, filter);

  return (
    <>
      More{" "}
      {count > 0 ? (
        <Badge variant="secondary" className="text-current">
          {count}
        </Badge>
      ) : (
        <ChevronDownIcon className="size-4" data-icon="inline-end" />
      )}
    </>
  );
};

const isSearchable = (menu: FilterMenu) => menu.facets.some((facet) => facet.searchable);

const menusFor = (facets: Facet[], shown: number) => {
  const toMenu = (facet: Facet) => ({ facets: [facet], key: facet.key }) satisfies FilterMenu;
  const leading = facets.filter((facet) => facet.trailing !== true);
  const rest = leading.slice(shown);

  return {
    leading: [
      ...leading.slice(0, shown).map(toMenu),
      ...(rest.length > 0 ? [{ facets: rest, key: MORE } satisfies FilterMenu] : []),
    ],
    trailing: facets.flatMap((facet) => (facet.trailing === true ? [toMenu(facet)] : [])),
  };
};

const FacetDrawer = ({ menu, filter }: { menu: FilterMenu; filter: GalleryFilter }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const label = menu.key === MORE ? "More filters" : (menu.facets[0]?.label ?? "");

  return (
    <Drawer
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        setQuery("");
      }}
    >
      <DrawerTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={triggerClassname(selectedCount(menu, filter) > 0)}
          />
        }
      >
        <MenuLabel menu={menu} filter={filter} />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="sr-only">
          <DrawerTitle>{label}</DrawerTitle>
          <DrawerDescription>Select filters</DrawerDescription>
        </DrawerHeader>
        <div className="mt-4 border-t">
          {isSearchable(menu) && <FilterInput value={query} onChange={setQuery} />}
          <FacetPanel
            facets={menu.facets}
            filter={filter}
            query={query}
            onNavigate={() => {
              setOpen(false);
            }}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
};

const DESKTOP_FACETS = 3;
const MOBILE_FACETS = 1;

export const FilterBar = ({ facets, filter }: { facets: Facet[]; filter: GalleryFilter }) => {
  const [query, setQuery] = useState("");
  const [openKey, setOpenKey] = useState<FilterMenu["key"] | null>(null);

  const desktop = menusFor(facets, DESKTOP_FACETS);
  const mobile = menusFor(facets, MOBILE_FACETS);
  const activeMenu = [...desktop.leading, ...desktop.trailing].find((menu) => menu.key === openKey);

  const trigger = (menu: FilterMenu) => (
    <NavigationMenuItem key={menu.key} value={menu.key} render={<div />}>
      <NavigationMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={triggerClassname(selectedCount(menu, filter) > 0)}
          />
        }
      >
        <MenuLabel menu={menu} filter={filter} />
      </NavigationMenuTrigger>
      <NavigationMenuContent className={isSearchable(menu) ? "w-64" : "w-48"}>
        <FacetPanel
          facets={menu.facets}
          filter={filter}
          query={query}
          onNavigate={() => {
            setOpenKey(null);
          }}
        />
      </NavigationMenuContent>
    </NavigationMenuItem>
  );

  const drawer = (menu: FilterMenu) => <FacetDrawer key={menu.key} menu={menu} filter={filter} />;

  return (
    <>
      <NavigationMenu
        className="w-full max-md:hidden"
        value={openKey}
        onValueChange={(value) => {
          setOpenKey(value);
          setQuery("");
        }}
      >
        <NavigationMenuList render={<div />} className="gap-2">
          {desktop.leading.map(trigger)}
          <div className="ml-auto flex items-center gap-3">{desktop.trailing.map(trigger)}</div>
        </NavigationMenuList>
        <NavigationMenuPortal>
          <NavigationMenuPositioner>
            <NavigationMenuPopup>
              {activeMenu !== undefined && isSearchable(activeMenu) && (
                <FilterInput value={query} onChange={setQuery} />
              )}
              <NavigationMenuViewport />
            </NavigationMenuPopup>
          </NavigationMenuPositioner>
        </NavigationMenuPortal>
      </NavigationMenu>
      <div className="flex w-full items-center gap-2 md:hidden">
        {mobile.leading.map(drawer)}
        <div className="ml-auto flex items-center gap-3">{mobile.trailing.map(drawer)}</div>
      </div>
    </>
  );
};
