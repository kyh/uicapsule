"use client";

import { memo } from "react";
import type { ReactNode } from "react";
import { ArrowLeftIcon, ArrowRightIcon, ExternalLinkIcon } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { cn } from "cn";

import { tagLabel } from "@repo/contract/reference/shared-tags";
import type { ComponentSummary } from "#/lib/references/component-schema.ts";
import { InstallTabs } from "./install-tabs.tsx";
import { PersonAvatar } from "./person-avatar.tsx";

/** A quiet inline link, as the detail panels set them. */
export const LINK_CLASS =
  "text-muted-foreground hover:text-foreground underline decoration-dotted underline-offset-4 transition-colors";

/** One titled block of a detail panel. */
export const SECTION_CLASS = "flex flex-col gap-2 border-b px-4 py-4";

/** A titled section of a detail panel, a component's or a reference's. */
export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={SECTION_CLASS}>
    <h2 className="text-muted-foreground text-(length:--text-ui)">{title}</h2>
    {children}
  </section>
);

const InfoPanelBase = ({ component }: { component: ComponentSummary }) => (
  <div className="flex flex-col">
    <header className="flex flex-col gap-1 border-b px-4 py-4">
      <h1 className="text-lg font-semibold select-text">{component.name}</h1>
      <p className="text-muted-foreground text-sm text-pretty select-text">
        {component.description}
      </p>
    </header>
    {component.type === "local" ? (
      <InstallTabs component={component} className={SECTION_CLASS} />
    ) : (
      <Section title="Source">
        <a
          href={component.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className={cn(LINK_CLASS, "flex items-center gap-1 text-sm")}
        >
          <span className="cap-center">View source on GitHub</span>
          <ExternalLinkIcon className="size-3.5 shrink-0" />
        </a>
      </Section>
    )}
    <Section title="Tags">
      <div className="flex flex-wrap gap-1.5">
        {component.tags.map((tag) => (
          <Badge key={tag} variant="secondary">
            {tagLabel(tag)}
          </Badge>
        ))}
      </div>
    </Section>
    {component.authors && (
      <Section title="Author">
        <ul className="flex flex-col gap-2 text-sm select-text">
          {component.authors.map((author) => (
            <li key={author.url} className="flex items-center gap-2">
              <PersonAvatar person={author} />
              <a href={author.url} target="_blank" rel="noreferrer" className={LINK_CLASS}>
                {author.name}
              </a>
            </li>
          ))}
        </ul>
      </Section>
    )}
    {component.inspiredBy && (
      <Section title="Inspired by">
        <ul className="flex flex-col gap-1 text-xs select-text">
          {component.inspiredBy.map((link) => (
            <li key={link.url}>
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
              >
                <span className="cap-center">{link.label}</span>
                <ExternalLinkIcon className="size-3 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
      </Section>
    )}
    {component.requestedBy && (
      <Section title="Requested by">
        <div className="flex items-center gap-2 text-sm select-text">
          <PersonAvatar person={component.requestedBy} />
          <a
            href={component.requestedBy.url}
            target="_blank"
            rel="noreferrer"
            className={LINK_CLASS}
          >
            {component.requestedBy.name}
          </a>
        </div>
      </Section>
    )}
  </div>
);

export const InfoPanel = memo(InfoPanelBase);

const PAGER = {
  next: { Icon: ArrowRightIcon, label: "Next", shortcut: "j" },
  prev: { Icon: ArrowLeftIcon, label: "Previous", shortcut: "k" },
} as const;

interface PagerButtonProps {
  direction: keyof typeof PAGER;
  component: ComponentSummary | undefined;
  onSelect: (slug: string) => void;
}

const PagerButton = ({ direction, component, onSelect }: PagerButtonProps) => {
  const { Icon, label, shortcut } = PAGER[direction];
  const icon = <Icon data-icon={direction === "prev" ? "inline-start" : "inline-end"} />;

  return (
    <Button
      variant="quiet"
      size="sm"
      disabled={!component}
      aria-label={component ? `${label}: ${component.name}` : label}
      aria-keyshortcuts={shortcut}
      className={cn(
        "max-w-[calc(100%+var(--pad-icon))] min-w-0",
        direction === "prev"
          ? "-ml-(--pad-icon) justify-self-start"
          : "-mr-(--pad-icon) justify-self-end",
      )}
      onClick={() => {
        if (component) {
          onSelect(component.slug);
        }
      }}
    >
      {direction === "prev" && icon}
      <span className="cap-center truncate">{component?.name ?? label}</span>
      {direction === "next" && icon}
    </Button>
  );
};

interface InfoPagerProps {
  prev: ComponentSummary | undefined;
  next: ComponentSummary | undefined;
  onSelect: (slug: string) => void;
}

const InfoPagerBase = ({ prev, next, onSelect }: InfoPagerProps) => (
  <nav
    aria-label="Browse components"
    className="grid h-12 shrink-0 grid-cols-2 items-center gap-1 border-t px-4"
  >
    <PagerButton direction="prev" component={prev} onSelect={onSelect} />
    <PagerButton direction="next" component={next} onSelect={onSelect} />
  </nav>
);

export const InfoPager = memo(InfoPagerBase);
