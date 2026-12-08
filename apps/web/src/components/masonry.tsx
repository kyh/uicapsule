"use client";

import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useMediaQuery } from "@repo/ui/hooks/use-media-query";
import { noop } from "@tanstack/react-query";
import { cn } from "cn";

import { dealColumns } from "#/lib/masonry.ts";

const subscribeToNothing = () => noop;

const useHydrated = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

/**
 * Items in one, two or three columns, hairline gaps between them. The server renders one column, so
 * the page stays pending until the browser knows how many fit.
 */
export const Masonry = <T,>({
  children,
  className,
  heightOf,
  items,
}: {
  children: (item: T) => ReactNode;
  className?: string;
  /** An item's estimated height, as a share of its column's width. */
  heightOf: (item: T) => number;
  items: T[];
}) => {
  const hydrated = useHydrated();
  const two = useMediaQuery("(min-width: 640px)");
  const three = useMediaQuery("(min-width: 1024px)");
  const columns = dealColumns(items, 1 + Number(two) + Number(three), heightOf);

  return (
    <div
      className={cn("flex items-start gap-px", className)}
      data-page-pending={hydrated ? undefined : true}
    >
      {columns.map((column, index) => (
        <div key={index} className="flex min-w-0 flex-1 flex-col gap-px">
          {column.map(children)}
        </div>
      ))}
    </div>
  );
};
