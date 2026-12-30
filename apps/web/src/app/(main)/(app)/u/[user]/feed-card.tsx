"use client";

import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { inFlightBuilds } from "@repo/contract/build/build-status";
import type { OwnBuild } from "@repo/contract/build/build-contract";
import type { ReferenceSummary } from "@repo/contract/reference/reference-contract";
import { isSettling, referenceSlug } from "@repo/contract/reference/reference-schema";
import { Badge } from "@repo/ui/components/badge";

import { MediaReveal } from "#/components/media-reveal.tsx";
import { BuildingDot, SettlingDot } from "#/components/building-dot.tsx";

import { PREVIEW_RATIO, mediaRatio } from "./feed.ts";
import type { FeedReference } from "./feed.ts";

const Card = ({
  badge,
  children,
  id,
  link,
  media,
  menu,
  name,
  status,
}: {
  badge: ReactNode;
  children?: ReactNode;
  id: string;
  link: ComponentProps<typeof Link>;
  media?: ReactNode;
  menu?: ReactNode;
  name: string;
  status?: ReactNode;
}) => (
  <article
    id={id}
    className="bg-background relative flex scroll-mt-20 flex-col gap-3 p-4 shadow-[0_0_0_1px_var(--rule)] transition-colors hover:bg-[color-mix(in_srgb,var(--primary)_5%,var(--background))]"
  >
    {media}
    <div className="flex min-h-6 items-center gap-2 font-mono text-xs">
      <h2 className="flex min-w-0 flex-1 items-center gap-2">
        <Link
          {...link}
          className="truncate after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          {name}
        </Link>
        {status}
      </h2>
      {badge}
      {menu}
    </div>
    {children}
  </article>
);

const Note = ({ children }: { children: string }) =>
  children === "" ? null : (
    <p className="text-muted-foreground line-clamp-3 text-sm whitespace-pre-line">{children}</p>
  );

/**
 * A published component, running. Its preview is laid out at twice the card's width. `building` shows
 * the green dot while another build of its reference is under way.
 */
export const ComponentCard = ({
  building = false,
  children,
  component,
  menu,
}: {
  building?: boolean;
  children?: ReactNode;
  component: OwnBuild;
  menu?: ReactNode;
}) => {
  const isPublic = component.visibility === "public";

  return (
    <Card
      badge={isPublic ? null : <Badge variant="outline">Private</Badge>}
      id={component.slug}
      link={
        isPublic
          ? { href: component.path }
          : { href: component.previewUrl, rel: "noreferrer", target: "_blank" }
      }
      media={
        <div inert className="overflow-hidden" style={{ aspectRatio: PREVIEW_RATIO }}>
          <div className="size-[200%] origin-top-left scale-50">
            <MediaReveal
              className="size-full"
              iframe={{ src: component.previewUrl, title: component.name, type: "local" }}
            />
          </div>
        </div>
      }
      menu={menu}
      name={component.name}
      status={building ? <BuildingDot /> : null}
    >
      <Note>{component.description}</Note>
      {children}
    </Card>
  );
};

const ReferenceMedia = ({ reference }: { reference: FeedReference }) => {
  const [file] = reference.files;

  if (!file) {
    return null;
  }

  const isVideo = file.contentType.startsWith("video/");

  return (
    <div style={{ aspectRatio: mediaRatio(reference.ratio) }}>
      <MediaReveal
        className="size-full"
        image={isVideo ? undefined : file.url}
        unoptimized
        video={isVideo ? file.url : undefined}
      />
    </div>
  );
};

/** What a saved reference is, in a word: a video, a screenshot, or only a link. */
export const captureLabel = ({ files: [file] }: Pick<FeedReference, "files">) => {
  if (file === undefined) {
    return "Link";
  }

  return file.contentType.startsWith("video/") ? "Video" : "Screenshot";
};

/** The dot beside an owner's reference while it is being built or filled in. */
export const ReferenceStatus = ({ reference }: { reference: ReferenceSummary }) => {
  if (inFlightBuilds(reference.builds).length > 0) {
    return <BuildingDot />;
  }

  return isSettling(reference.status) ? <SettlingDot /> : null;
};

/** Something saved to be built: its capture in a box sized before it loads, or only its note. */
export const ReferenceCard = ({
  badge,
  children,
  menu,
  reference,
  status,
}: {
  badge?: string;
  children?: ReactNode;
  menu?: ReactNode;
  reference: FeedReference;
  status?: ReactNode;
}) => (
  <Card
    badge={<Badge variant="secondary">{badge ?? captureLabel(reference)}</Badge>}
    id={referenceSlug(reference.id)}
    link={{ href: `/ui/${referenceSlug(reference.id)}` }}
    media={<ReferenceMedia reference={reference} />}
    menu={menu}
    name={reference.name}
    status={status}
  >
    {reference.files.length === 0 ? <Note>{reference.description}</Note> : null}
    {children}
  </Card>
);
