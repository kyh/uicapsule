"use client";

import { Badge } from "@repo/ui/components/badge";
import { useWebHaptics } from "web-haptics/react";

import type { Cover } from "#/lib/assets.ts";
import { elementBadge } from "#/lib/content/content-categories.ts";
import { MediaReveal } from "#/components/media-reveal.tsx";
import { PrefetchLink } from "#/components/prefetch-link.tsx";

interface ContentPreviewProps {
  slug: string;
  name: string;
  index: number;
  tags: string[];
  isNew: boolean;
  cover?: Cover;
}

export const ContentPreview = ({ slug, name, index, tags, isNew, cover }: ContentPreviewProps) => {
  const { trigger } = useWebHaptics();
  const badge = elementBadge(tags);

  return (
    <PrefetchLink
      className="bg-background rule-t group flex flex-col justify-between gap-3 p-4 text-lg transition-colors before:-top-px hover:bg-[color-mix(in_srgb,var(--primary)_5%,var(--background))]"
      href={`/ui/${slug}`}
      onClick={() => {
        void trigger("selection");
      }}
    >
      <div className="grid">
        <MediaReveal
          className="col-start-1 row-start-1 aspect-video w-full"
          image={cover?.type === "image" ? cover.url : undefined}
          video={cover?.type === "video" ? cover.url : undefined}
        />
        {isNew && (
          <Badge
            className="bg-background/80 relative col-start-1 row-start-1 m-2 self-start justify-self-start backdrop-blur-sm"
            variant="outline"
          >
            New
          </Badge>
        )}
      </div>
      <div className="flex justify-between font-mono text-xs">
        <p>{name}</p>
        <p className="text-muted-foreground group-hover:text-primary transition">
          {badge !== undefined && badge !== "" ? (
            <Badge variant="secondary">{badge}</Badge>
          ) : (
            String(index).padStart(3, "0")
          )}
        </p>
      </div>
    </PrefetchLink>
  );
};
