"use client";

import type { OwnComponent } from "@repo/contract/component/component-contract";

import { ComponentCard } from "./feed-card.tsx";
import { FeedLayout } from "./feed-layout.tsx";
import { feedItems } from "./feed.ts";

/** A profile as a visitor sees it: its public components. */
export const PublicFeed = ({ components }: { components: OwnComponent[] }) => (
  <FeedLayout items={feedItems(components, [])}>
    {(item) =>
      item.kind === "component" ? <ComponentCard key={item.id} component={item.component} /> : null
    }
  </FeedLayout>
);
