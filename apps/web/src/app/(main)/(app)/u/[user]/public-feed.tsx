"use client";

import type { OwnComponent, PublicReference } from "@repo/contract/reference/reference-contract";

import { ComponentCard, ReferenceCard } from "./feed-card.tsx";
import { FeedLayout } from "./feed-layout.tsx";
import { publicFeedItems } from "./feed.ts";

/** A profile as a visitor sees it: its public components and references. */
export const PublicFeed = ({
  components,
  references,
}: {
  components: OwnComponent[];
  references: PublicReference[];
}) => (
  <FeedLayout items={publicFeedItems(components, references)}>
    {(item) =>
      item.kind === "component" ? (
        <ComponentCard key={item.id} component={item.component} />
      ) : (
        <ReferenceCard key={item.id} reference={item.reference} />
      )
    }
  </FeedLayout>
);
