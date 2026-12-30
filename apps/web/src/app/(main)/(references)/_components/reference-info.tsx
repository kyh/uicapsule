"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import { inFlightBuilds } from "@repo/contract/reference/build-status";
import type { PublicReference, Reference } from "@repo/contract/reference/reference-contract";
import { isSettling } from "@repo/contract/reference/reference-schema";
import { profilePath } from "@repo/contract/reference/component-schema";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";

import { BuildingDot, SettlingDot } from "#/components/building-dot.tsx";
import {
  OwnAgentButton,
  ReferenceBuildActions,
  useInvalidateReferences,
} from "#/components/reference-build.tsx";
import { orpc } from "#/orpc/react.tsx";
import { LINK_CLASS, SECTION_CLASS, Section } from "./info-panel.tsx";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return url;
  }
};

const savedOn = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

const Description = ({ children }: { children: string }) =>
  children === "" ? null : (
    <p className="text-muted-foreground text-sm text-pretty whitespace-pre-line select-text">
      {children}
    </p>
  );

const VisualDescription = ({ children }: { children: string | null }) =>
  children === null || children === "" ? null : (
    <Section title="What it shows">
      <p className="text-muted-foreground text-sm text-pretty select-text">{children}</p>
    </Section>
  );

const Tags = ({ tags }: { tags: string[] }) =>
  tags.length === 0 ? null : (
    <Section title="Tags">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <Badge key={tag} variant="secondary">
            {tag}
          </Badge>
        ))}
      </div>
    </Section>
  );

const MadeBy = ({ author }: { author: Reference["author"] }) =>
  author === null || author.name === "" ? null : (
    <Section title="Made by">
      {author.url === "" ? (
        <span className="text-sm select-text">{author.name}</span>
      ) : (
        <a href={author.url} target="_blank" rel="noreferrer" className={cn(LINK_CLASS, "text-sm")}>
          {author.name}
        </a>
      )}
    </Section>
  );

const SavedFrom = ({ children, url }: { children?: ReactNode; url: string }) => (
  <Section title="Saved from">
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={cn(LINK_CLASS, "flex items-center gap-1 text-sm")}
    >
      <span className="cap-center">{hostOf(url)}</span>
      <ExternalLinkIcon className="size-3.5" />
    </a>
    {children}
  </Section>
);

const Links = ({ links }: { links: string[] }) =>
  links.length === 0 ? null : (
    <Section title="Links">
      <ul className="flex flex-col gap-1 text-xs select-text">
        {links.map((link) => (
          <li key={link}>
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 break-all transition-colors"
            >
              <span className="cap-center">{hostOf(link)}</span>
              <ExternalLinkIcon className="size-3 shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );

const Saved = ({ at }: { at: Date }) => (
  <Section title="Saved">
    <p className="text-sm">{savedOn.format(at)}</p>
  </Section>
);

const WhoCanSee = ({ reference }: { reference: Reference }) => {
  const invalidate = useInvalidateReferences();
  const update = useMutation(orpc.reference.update.mutationOptions({ onSettled: invalidate }));
  const isPublic = reference.visibility === "public";

  return (
    <Section title="Who can see it">
      <p className="text-sm text-pretty">
        {isPublic
          ? "Anyone. It\u2019s on your profile and in search. The code saved from the page stays private."
          : "Only you."}
      </p>
      <Button
        size="sm"
        variant="outline"
        className="self-start"
        loading={update.isPending}
        onClick={() => {
          update.mutate({ id: reference.id, visibility: isPublic ? "private" : "public" });
        }}
      >
        {isPublic ? "Make private" : "Make public"}
      </Button>
      {update.error ? (
        <span className="text-destructive text-xs">{update.error.message}</span>
      ) : null}
    </Section>
  );
};

/**
 * A reference's details as its owner sees them, laid out like a component's info panel: where a
 * component has its install command, a reference, a component not built yet, has the ways to build it.
 */
export const ReferenceInfo = ({ handle, reference }: { handle: string; reference: Reference }) => (
  <div className="flex flex-col">
    <header className="flex flex-col gap-1 border-b px-4 py-4">
      <p className="text-muted-foreground text-(length:--text-ui)">Reference</p>
      <div className="flex items-center gap-2">
        <h1 className="cap-center min-w-0 text-lg font-semibold select-text">{reference.name}</h1>
        {inFlightBuilds(reference.builds).length > 0 ? <BuildingDot /> : null}
        {inFlightBuilds(reference.builds).length === 0 && isSettling(reference.status) ? (
          <SettlingDot />
        ) : null}
      </div>
      {reference.status === "failed" ? (
        <p className="text-muted-foreground text-xs">
          Couldn&rsquo;t fetch everything from where it was saved. What you added is kept.
        </p>
      ) : null}
      <Description>{reference.description}</Description>
    </header>
    <section className={SECTION_CLASS}>
      <h2 className="text-muted-foreground text-(length:--text-ui)">Build this</h2>
      <ReferenceBuildActions handle={handle} reference={reference} />
    </section>
    <VisualDescription>{reference.visualDescription}</VisualDescription>
    <Tags tags={reference.tags} />
    <WhoCanSee reference={reference} />
    <MadeBy author={reference.author} />
    {reference.source ? (
      <SavedFrom url={reference.source.url}>
        {reference.source.selector === null ? null : (
          <code className="text-muted-foreground font-mono text-xs break-all select-text">
            {reference.source.selector}
          </code>
        )}
        {reference.source.spec === null ? null : (
          <p className="text-muted-foreground text-xs">
            Its styles, states, keyframes and fonts were captured for your agent.
          </p>
        )}
      </SavedFrom>
    ) : null}
    <Links links={reference.links} />
    <Saved at={reference.createdAt} />
  </div>
);

/** A public reference's details as anyone but its owner sees them, with the public components built from it. */
export const PublicReferenceInfo = ({ reference }: { reference: PublicReference }) => (
  <div className="flex flex-col">
    <header className="flex flex-col gap-1 border-b px-4 py-4">
      <p className="text-muted-foreground text-(length:--text-ui)">
        Reference by{" "}
        <Link className={LINK_CLASS} href={profilePath(reference.handle)}>
          @{reference.handle}
        </Link>
      </p>
      <h1 className="text-lg font-semibold select-text">{reference.name}</h1>
      <Description>{reference.description}</Description>
    </header>
    <Section title="Build this">
      <div className="flex">
        <OwnAgentButton id={reference.id} own={false} />
      </div>
    </Section>
    {reference.builds.length === 0 ? null : (
      <Section title="Built from it">
        <ul className="flex flex-col gap-1 text-sm">
          {reference.builds.map((build) => (
            <li key={build.path}>
              <a className={LINK_CLASS} href={build.path}>
                {build.name}
              </a>
            </li>
          ))}
        </ul>
      </Section>
    )}
    <VisualDescription>{reference.visualDescription}</VisualDescription>
    <Tags tags={reference.tags} />
    <MadeBy author={reference.author} />
    {reference.source ? <SavedFrom url={reference.source.url} /> : null}
    <Links links={reference.links} />
    <Saved at={reference.createdAt} />
  </div>
);
