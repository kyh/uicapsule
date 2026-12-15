"use client";

import { ExternalLinkIcon } from "lucide-react";
import type { Reference } from "@repo/contract/reference/reference-contract";
import { isSettling } from "@repo/contract/reference/reference-schema";
import { Badge } from "@repo/ui/components/badge";
import { cn } from "cn";

import { BuildingDot, SettlingDot } from "#/components/building-dot.tsx";
import { ReferenceBuildActions, buildLabel } from "#/components/reference-build.tsx";
import { LINK_CLASS, SECTION_CLASS, Section } from "./info-panel.tsx";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return url;
  }
};

const savedOn = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

/**
 * A reference's details, laid out like a component's info panel: where a component has its install
 * command, a reference, a component not built yet, has the ways to build it.
 */
export const ReferenceInfo = ({ handle, reference }: { handle: string; reference: Reference }) => (
  <div className="flex flex-col">
    <header className="flex flex-col gap-1 border-b px-4 py-4">
      <p className="text-muted-foreground text-xs font-medium">Reference</p>
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 text-lg font-medium select-text">{reference.name}</h1>
        {reference.build?.status === "building" ? <BuildingDot build={reference.build} /> : null}
        {reference.build?.status !== "building" && isSettling(reference.status) ? (
          <SettlingDot />
        ) : null}
      </div>
      {reference.status === "failed" ? (
        <p className="text-muted-foreground text-xs">
          Couldn&rsquo;t fetch everything from where it was saved. What you added is kept.
        </p>
      ) : null}
      {reference.description === "" ? null : (
        <p className="text-muted-foreground text-sm text-pretty whitespace-pre-line select-text">
          {reference.description}
        </p>
      )}
    </header>
    <section className={SECTION_CLASS}>
      <h2 className="text-muted-foreground text-xs font-medium">Build this</h2>
      {reference.build?.status === "building" && reference.build.sessionId !== null ? null : (
        <p className="text-sm">{buildLabel(reference.build)}</p>
      )}
      <ReferenceBuildActions handle={handle} reference={reference} />
    </section>
    {reference.tags.length === 0 ? null : (
      <Section title="Tags">
        <div className="flex flex-wrap gap-1.5">
          {reference.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>
      </Section>
    )}
    {reference.author === null || reference.author.name === "" ? null : (
      <Section title="Made by">
        {reference.author.url === "" ? (
          <span className="text-sm select-text">{reference.author.name}</span>
        ) : (
          <a
            href={reference.author.url}
            target="_blank"
            rel="noreferrer"
            className={cn(LINK_CLASS, "text-sm")}
          >
            {reference.author.name}
          </a>
        )}
      </Section>
    )}
    {reference.source ? (
      <Section title="Saved from">
        <a
          href={reference.source.url}
          target="_blank"
          rel="noreferrer"
          className={cn(LINK_CLASS, "flex items-center gap-1 text-sm")}
        >
          {hostOf(reference.source.url)}
          <ExternalLinkIcon className="size-3.5" />
        </a>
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
      </Section>
    ) : null}
    {reference.links.length === 0 ? null : (
      <Section title="Links">
        <ul className="flex flex-col gap-1 text-xs select-text">
          {reference.links.map((link) => (
            <li key={link}>
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 break-all transition-colors"
              >
                {hostOf(link)}
                <ExternalLinkIcon className="size-3 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
      </Section>
    )}
    <Section title="Saved">
      <p className="text-sm">{savedOn.format(reference.createdAt)}</p>
    </Section>
  </div>
);
