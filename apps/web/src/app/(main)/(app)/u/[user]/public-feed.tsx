"use client";

import type { OwnBuild } from "@repo/contract/build/build-contract";
import type { PublicReference } from "@repo/contract/reference/reference-contract";

import { ComponentCard, ReferenceCard } from "./feed-card.tsx";
import { FeedLayout } from "./feed-layout.tsx";
import { publicFeedItems } from "./feed.ts";

/** A profile as a visitor sees it: its public components and references. */
export const PublicFeed = ({
  components,
  references,
}: {
  components: OwnBuild[];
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
