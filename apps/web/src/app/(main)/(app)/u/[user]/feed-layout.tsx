"use client";

import type { ReactNode } from "react";

import { Masonry } from "#/components/masonry.tsx";

import { cardHeight } from "./feed.ts";
import type { FeedItem } from "./feed.ts";

/** How a profile lays its feed out. */
export const FeedLayout = ({
  children,
  items,
}: {
  children: (item: FeedItem) => ReactNode;
  items: FeedItem[];
}) => (
  <div className="hatch rule-t isolate flex-1">
    <Masonry heightOf={cardHeight} items={items}>
      {children}
    </Masonry>
  </div>
);
