import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string> {
  label: string;
  value: T;
  items: TabItem<T>[];
  onValueChange: (value: T) => void;
  numbered?: boolean;
  children: ReactNode;
}

/** A tablist with arrow-key roving; `numbered` prefixes each tab with its index. */
export const Tabs = <T extends string>({
  label,
  value,
  items,
  onValueChange,
  numbered,
  children,
}: TabsProps<T>) => (
  <TabsPrimitive.Root
    data-slot="tabs"
    onValueChange={(next) => {
      const item = items.find((entry) => entry.value === next);

      if (item) {
        onValueChange(item.value);
      }
    }}
    value={value}
  >
    <TabsPrimitive.List
      activateOnFocus
      aria-label={label}
      className={numbered === true ? "hx-ntabs" : "hx-tabs"}
      data-slot="tabs-list"
    >
      {items.map((item, index) => (
        <TabsPrimitive.Tab
          className={numbered === true ? "hx-ntab" : "hx-tab"}
          data-slot="tabs-trigger"
          key={item.value}
          value={item.value}
        >
          {numbered === true ? (
            <span className="hx-ntab-index">{String(index + 1).padStart(2, "0")}</span>
          ) : null}
          {item.label}
          {item.count === undefined ? null : <span className="hx-tab-count">{item.count}</span>}
        </TabsPrimitive.Tab>
      ))}
    </TabsPrimitive.List>
    <TabsPrimitive.Panel data-slot="tabs-content" value={value}>
      {children}
    </TabsPrimitive.Panel>
  </TabsPrimitive.Root>
);

interface CrumbsProps {
  path: string[];
  onNavigate?: (index: number) => void;
}

/** A trail of path segments ending at the current page. */
export const Breadcrumb = ({ path, onNavigate }: CrumbsProps) => (
  <nav aria-label="Breadcrumb">
    <ol className="hx-crumbs hx-code">
      {path.map((segment, index) => (
        <li className="hx-row hx-gap-2" key={segment}>
          {index > 0 ? (
            <span aria-hidden className="hx-crumb-sep">
              /
            </span>
          ) : null}
          {index === path.length - 1 ? (
            <span aria-current="page" className="hx-ink-1">
              {segment}
            </span>
          ) : (
            <button onClick={() => onNavigate?.(index)} type="button">
              {segment}
            </button>
          )}
        </li>
      ))}
    </ol>
  </nav>
);

interface PaginationProps {
  page: number;
  pages: number;
  onPageChange: (page: number) => void;
}

const windowed = (page: number, pages: number) => {
  const wanted = new Set([1, pages, page - 1, page, page + 1]);

  return [...wanted].filter((value) => value >= 1 && value <= pages).toSorted((a, b) => a - b);
};

/** Previous, numbered pages with gaps, and next. */
export const Pagination = ({ page, pages, onPageChange }: PaginationProps) => {
  const shown = windowed(page, pages);

  return (
    <nav aria-label="Pages" className="hx-pages">
      <button
        className="hx-page-btn hx-label-sm"
        disabled={page === 1}
        onClick={() => {
          onPageChange(page - 1);
        }}
        type="button"
      >
        Prev
      </button>
      {shown.map((value, index) => (
        <span className="hx-row hx-gap-1" key={value}>
          {index > 0 && value - (shown[index - 1] ?? value) > 1 ? (
            <span aria-hidden className="hx-code-sm hx-ink-3">
              ..
            </span>
          ) : null}
          <button
            aria-current={value === page ? "page" : undefined}
            aria-label={`Page ${value}`}
            className="hx-page-btn"
            onClick={() => {
              onPageChange(value);
            }}
            type="button"
          >
            {String(value).padStart(2, "0")}
          </button>
        </span>
      ))}
      <button
        className="hx-page-btn hx-label-sm"
        disabled={page === pages}
        onClick={() => {
          onPageChange(page + 1);
        }}
        type="button"
      >
        Next
      </button>
    </nav>
  );
};
