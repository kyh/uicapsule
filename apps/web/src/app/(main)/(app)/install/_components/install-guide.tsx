import type { ReactNode } from "react";
import { PlugIcon, PuzzleIcon } from "lucide-react";
import { CopyButton } from "@repo/ui/components/copy-button";
import { Logo } from "@repo/ui/components/logo";
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { CodeSnippet } from "#/components/code-snippet.tsx";
import { JsonLd } from "#/components/json-ld.tsx";
import {
  canonicalAlternates,
  pageOpenGraph,
  pageTwitter,
  shareCardImage,
} from "#/lib/agent/page-metadata.ts";
import { installSectionHeadings, slugifyHeading } from "#/lib/agent/site-pages.ts";
import { buildProsePageGraph } from "#/lib/agent/structured-data.ts";
import { siteConfig } from "#/lib/site-config.ts";

import { Inline } from "../../_components/prose-page.tsx";
import { HeroAction, HeroLink } from "./hero-action.tsx";

import type { InstallGuide, PageCopy, ProsePage } from "#/lib/agent/site-pages.ts";
import type { LucideIcon } from "lucide-react";
import type { Metadata } from "next";

export const installMetadata = (guide: PageCopy) => {
  const image = shareCardImage(guide.path, guide.title);

  return {
    alternates: canonicalAlternates(guide.path),
    description: guide.description,
    openGraph: pageOpenGraph(guide.path, {
      description: guide.description,
      image,
      title: guide.title,
    }),
    title: guide.title,
    twitter: pageTwitter({ description: guide.description, image, title: guide.title }),
  } satisfies Metadata;
};

const icons = { plug: PlugIcon, puzzle: PuzzleIcon } satisfies Record<
  InstallGuide["icon"],
  LucideIcon
>;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-4">
    <h2 id={slugifyHeading(title)} className="text-foreground scroll-mt-20 text-lg font-medium">
      {title}
    </h2>
    {children}
  </section>
);

const Listing = ({ guide }: { guide: InstallGuide }) => {
  const Icon = icons[guide.icon];

  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="bg-muted/50 flex size-14 shrink-0 items-center justify-center rounded-xl border">
          <Icon aria-hidden="true" className="size-6" strokeWidth={1.5} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl leading-tight font-medium">{guide.heading}</h1>
          <p className="text-muted-foreground text-pretty">
            By {siteConfig.author.name}
            <span aria-hidden="true"> · </span>
            {guide.description}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {guide.secondary ? (
          <HeroLink href={guide.secondary.href} label={guide.secondary.label} variant="outline" />
        ) : null}
        <HeroAction action={guide.action} />
      </div>
    </header>
  );
};

const tabClassName =
  "text-muted-foreground data-active:text-foreground dark:data-active:text-foreground h-auto flex-none rounded-none px-1 pt-0 pb-3 text-base font-normal";

const Steps = ({ steps }: { steps: InstallGuide["steps"] }) => (
  <ol className="flex flex-col gap-6">
    {steps.map((step, index) => (
      <li key={step.title} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3">
        <span className="bg-muted text-foreground flex size-6 items-center justify-center rounded-full text-xs tabular-nums">
          {index + 1}
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-foreground leading-6 font-medium">{step.title}</h3>
          <p className="text-muted-foreground leading-relaxed">
            <Inline text={step.text} />
          </p>
          {step.code && <CodeSnippet text={step.code.text} label={step.code.label} />}
        </div>
      </li>
    ))}
  </ol>
);

const Prompts = ({ prompts }: { prompts: NonNullable<InstallGuide["prompts"]> }) => (
  <ul className="divide-y rounded-xl border">
    {prompts.map((prompt) => (
      <li key={prompt.title} className="flex items-center gap-3 py-2 pr-2 pl-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:gap-3">
          <span className="text-muted-foreground w-24 shrink-0 text-sm">{prompt.title}</span>
          <span className="text-foreground text-sm">{prompt.text}</span>
        </div>
        <CopyButton value={prompt.text} label={`Copy the ${prompt.title} prompt`} />
      </li>
    ))}
  </ul>
);

const CardRow = ({ row }: { row: InstallGuide["card"]["rows"][number] }) => (
  <div className="grid gap-x-6 gap-y-1 sm:grid-cols-[11rem_minmax(0,1fr)]">
    <dt className="text-muted-foreground">{row.label}</dt>
    <dd className="text-foreground flex min-w-0 items-center gap-1 leading-relaxed">
      {row.copy === undefined ? (
        (row.text ?? (
          <span className="flex flex-wrap gap-x-1">
            {(row.names ?? []).map((name, index, names) => (
              <span key={name}>
                <code className="text-[0.8125rem]">{name}</code>
                {index < names.length - 1 ? "," : ""}
              </span>
            ))}
          </span>
        ))
      ) : (
        <>
          <code className="truncate text-[0.8125rem]">{row.copy}</code>
          <CopyButton value={row.copy} label={`Copy the ${row.label}`} size="icon-sm" />
        </>
      )}
    </dd>
  </div>
);

const Card = ({ card }: { card: InstallGuide["card"] }) => (
  <div className="bg-muted/30 rounded-xl border">
    <div className="flex items-center gap-3 border-b px-5 py-3.5">
      <span className="bg-background flex size-7 items-center justify-center rounded-md border">
        <Logo aria-hidden="true" className="text-foreground size-5" />
      </span>
      <span className="text-foreground font-medium">{siteConfig.name}</span>
      <span className="text-muted-foreground ml-auto text-sm">{card.note}</span>
    </div>
    <dl className="flex flex-col gap-4 px-5 py-4 text-sm">
      {card.rows.map((row) => (
        <CardRow key={row.label} row={row} />
      ))}
    </dl>
  </div>
);

const Entries = ({ items }: { items: InstallGuide["permissions"] }) => (
  <dl className="divide-y rounded-xl border">
    {items.map((item) => (
      <div
        key={item.title}
        className="grid gap-x-6 gap-y-1 px-5 py-4 text-sm sm:grid-cols-[11rem_minmax(0,1fr)]"
      >
        <dt className="text-foreground font-medium">{item.title}</dt>
        <dd className="text-muted-foreground leading-relaxed">
          <Inline text={item.text} />
        </dd>
      </div>
    ))}
  </dl>
);

const Facts = ({ guide }: { guide: InstallGuide }) => (
  <aside className="flex flex-col gap-7 text-sm lg:sticky lg:top-24 lg:self-start">
    {guide.facts.map((fact) => (
      <div key={fact.title} className="flex flex-col gap-1.5">
        <h2 className="text-muted-foreground">{fact.title}</h2>
        {fact.lines.map((line) => (
          <p key={line} className="text-foreground leading-relaxed text-pretty">
            <Inline text={line} />
          </p>
        ))}
      </div>
    ))}
    <div className="flex flex-col gap-1.5">
      <h2 className="text-muted-foreground">{installSectionHeadings.links}</h2>
      <ul className="flex flex-col gap-1.5">
        {guide.links.map((link) => (
          <li key={link.href} className="text-foreground">
            <Inline text={`[${link.label}](${link.href})`} />
          </li>
        ))}
      </ul>
    </div>
  </aside>
);

export const InstallGuideView = ({
  guide,
  page,
  showcase,
}: {
  guide: InstallGuide;
  page: ProsePage;
  showcase: ReactNode;
}) => (
  <>
    <JsonLd node={buildProsePageGraph(page)} />
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6 select-text sm:p-8 lg:px-12 lg:py-16">
      <Listing guide={guide} />
      <Tabs defaultValue="overview" className="gap-10">
        <TabsList className="h-auto w-full justify-start gap-6 rounded-none border-b bg-transparent p-0">
          <TabsIndicator className="bg-foreground top-auto -bottom-px h-0.5 rounded-none shadow-none" />
          <TabsTrigger value="overview" className={tabClassName}>
            {installSectionHeadings.overview}
          </TabsTrigger>
          <TabsTrigger value="permissions" className={tabClassName}>
            {installSectionHeadings.permissions}
          </TabsTrigger>
        </TabsList>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-16">
          <div className="min-w-0">
            <TabsContent value="overview" keepMounted className="flex flex-col gap-12">
              <div className="text-foreground flex flex-col gap-4 leading-relaxed text-pretty">
                {guide.overview.map((paragraph) => (
                  <p key={paragraph}>
                    <Inline text={paragraph} />
                  </p>
                ))}
              </div>
              <Section title={guide.featuresHeading}>{showcase}</Section>
              {guide.prompts && (
                <Section title={installSectionHeadings.prompts}>
                  <Prompts prompts={guide.prompts} />
                </Section>
              )}
              <Section title={installSectionHeadings.install}>
                <Steps steps={guide.steps} />
              </Section>
              <Section title={guide.card.title}>
                <Card card={guide.card} />
              </Section>
              <Section title={installSectionHeadings.faq}>
                <div className="flex flex-col gap-6">
                  {guide.faq.map((entry) => (
                    <div key={entry.title} className="flex flex-col gap-1.5">
                      <h3 id={slugifyHeading(entry.title)} className="text-foreground font-medium">
                        {entry.title}
                      </h3>
                      <p className="text-muted-foreground leading-relaxed">
                        <Inline text={entry.text} />
                      </p>
                    </div>
                  ))}
                </div>
              </Section>
            </TabsContent>
            <TabsContent value="permissions" keepMounted className="flex flex-col gap-12">
              <Section title={installSectionHeadings.permissions}>
                <Entries items={guide.permissions} />
              </Section>
              <Section title={guide.guaranteesHeading}>
                <Entries items={guide.guarantees} />
              </Section>
            </TabsContent>
          </div>
          <Facts guide={guide} />
        </div>
      </Tabs>
    </main>
  </>
);
