"use client";

import { memo } from "react";
import { cn } from "cn";
import { Badge } from "@repo/ui/components/badge";
import { triggerHaptic } from "@repo/ui/lib/haptics";

import type { Cover } from "#/lib/assets.ts";
import { elementBadge } from "#/lib/content/content-categories.ts";
import { MediaReveal } from "#/components/media-reveal.tsx";
import { PrefetchLink } from "#/components/prefetch-link.tsx";
import { WireframeLoader } from "#/components/wireframe-loader.tsx";

const cardClassname =
  "bg-background rule-t flex flex-col justify-between gap-3 p-4 text-lg before:-top-px";

const coverClassname = "col-start-1 row-start-1 aspect-video w-full";

interface ContentPreviewProps {
  slug: string;
  name: string;
  index: number;
  tags: string[];
  isNew: boolean;
  cover?: Cover;
}

const ContentPreviewBase = ({ slug, name, index, tags, isNew, cover }: ContentPreviewProps) => {
  const badge = elementBadge(tags);

  return (
    <PrefetchLink
      className={cn(
        cardClassname,
        "group transition-colors hover:bg-[color-mix(in_srgb,var(--primary)_5%,var(--background))]",
      )}
      href={`/ui/${slug}`}
      onClick={() => {
        void triggerHaptic("selection");
      }}
    >
      <div className="grid">
        <MediaReveal
          className={coverClassname}
          image={cover?.type === "image" ? cover.url : undefined}
          video={cover?.type === "video" ? cover.url : undefined}
        />
        {isNew && (
          <Badge
            className="relative col-start-1 row-start-1 m-2 self-start justify-self-start"
            variant="glass"
          >
            New
          </Badge>
        )}
      </div>
      <div className="flex items-center justify-between font-mono text-xs">
        <p>{name}</p>
        <p className="text-muted-foreground group-hover:text-primary transition">
          {badge !== undefined && badge !== "" ? (
            <Badge variant="secondary" className="-my-0.5">
              {badge}
            </Badge>
          ) : (
            String(index).padStart(3, "0")
          )}
        </p>
      </div>
    </PrefetchLink>
  );
};

/** One gallery card. Memoized: filtering and searching re-render the grid, not every cover. */
export const ContentPreview = memo(ContentPreviewBase);

/** A gallery card that is still being found: the wireframe a cover loads under, over a line for the name. */
export const ContentPreviewSkeleton = () => (
  <div className={cardClassname}>
    <div className="grid">
      <MediaReveal className={coverClassname} />
    </div>
    <WireframeLoader active={false} standsForPage={false} className="h-4 w-24" />
  </div>
);
