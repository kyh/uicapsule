import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Icon } from "./icon";

export interface TabEntry<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string> {
  label: string;
  tabs: readonly TabEntry<T>[];
  value: T;
  onValueChange: (value: T) => void;
  children: ReactNode;
}

/** Views of one object. The selected tab takes a 2px ink line; the panel swaps with a cut. */
export const Tabs = <T extends string>({
  label,
  tabs,
  value,
  onValueChange,
  children,
}: TabsProps<T>) => (
  <TabsPrimitive.Root
    className="fj-vstack"
    data-gap="16"
    data-slot="tabs"
    onValueChange={(next) => {
      const tab = tabs.find((entry) => entry.value === next);

      if (tab) {
        onValueChange(tab.value);
      }
    }}
    value={value}
  >
    <TabsPrimitive.List
      activateOnFocus
      aria-label={label}
      className="fj-tabs-list"
      data-slot="tabs-list"
    >
      {tabs.map((tab) => (
        <TabsPrimitive.Tab
          className="fj-tab"
          data-slot="tabs-trigger"
          key={tab.value}
          value={tab.value}
        >
          {tab.label}
          {tab.count === undefined ? null : <span>{tab.count}</span>}
        </TabsPrimitive.Tab>
      ))}
    </TabsPrimitive.List>
    <TabsPrimitive.Panel data-slot="tabs-content" value={value}>
      {children}
    </TabsPrimitive.Panel>
  </TabsPrimitive.Root>
);

export interface Crumb {
  label: string;
  href?: string;
}

const toCrumb = (item: string | Crumb) => (isCrumb(item) ? item : { label: item });

const isCrumb = (item: string | Crumb): item is Crumb => typeof item !== "string";

/** The path to this page. Earlier places that have an address link back; the last is plain text. */
export const Breadcrumb = ({
  items,
  label = "Breadcrumb",
}: {
  items: readonly (string | Crumb)[];
  label?: string;
}) => (
  <nav aria-label={label}>
    <ol className="fj-breadcrumb">
      {items.map((item, index) => {
        const crumb = toCrumb(item);
        const last = index === items.length - 1;

        return (
          <li className="fj-hstack" data-gap="4" key={crumb.label}>
            {last ? <span aria-current="location">{crumb.label}</span> : null}
            {!last && crumb.href !== undefined && crumb.href !== "" ? (
              <a href={crumb.href}>{crumb.label}</a>
            ) : null}
            {!last && (crumb.href === undefined || crumb.href === "") ? (
              <span>{crumb.label}</span>
            ) : null}
            {last ? null : (
              <span aria-hidden className="fj-breadcrumb-sep">
                /
              </span>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

interface PaginationProps {
  page: number;
  pages: number;
  onPageChange: (page: number) => void;
}

const pageList = (page: number, pages: number) => {
  const set = new Set([1, pages, page - 1, page, page + 1]);

  return [...set].filter((value) => value >= 1 && value <= pages).toSorted((a, b) => a - b);
};

export const Pagination = ({ page, pages, onPageChange }: PaginationProps) => {
  const list = pageList(page, pages);

  return (
    <nav aria-label="Pages" className="fj-pagination">
      <button
        aria-label="Previous page"
        className="fj-page-btn"
        disabled={page === 1}
        onClick={() => {
          onPageChange(page - 1);
        }}
        type="button"
      >
        <Icon icon={ChevronLeft} />
      </button>
      {list.map((value, index) => {
        const previous = list[index - 1];
        const gap = previous !== undefined && value - previous > 1;

        return (
          <span className="fj-hstack" data-gap="4" key={value}>
            {gap ? (
              <span aria-hidden className="fj-c-3 fj-t-label">
                …
              </span>
            ) : null}
            <button
              aria-current={value === page ? "page" : undefined}
              aria-label={`Page ${value}`}
              className="fj-page-btn"
              onClick={() => {
                onPageChange(value);
              }}
              type="button"
            >
              {value}
            </button>
          </span>
        );
      })}
      <button
        aria-label="Next page"
        className="fj-page-btn"
        disabled={page === pages}
        onClick={() => {
          onPageChange(page + 1);
        }}
        type="button"
      >
        <Icon icon={ChevronRight} />
      </button>
    </nav>
  );
};
