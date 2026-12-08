import type { ReactNode } from "react";
import Link from "next/link";
import { PlugIcon, PlusIcon, PuzzleIcon } from "lucide-react";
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
import { InstallButton, InstallMenu, InstallRow } from "./hero-action.tsx";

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
    <header className="rule-t rule-b flex flex-col gap-5 py-6 lg:flex-row lg:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span className="bg-muted flex size-14 shrink-0 items-center justify-center rounded-xl border">
          <Icon aria-hidden="true" className="size-6" strokeWidth={1.5} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl leading-tight font-medium">{guide.heading}</h1>
          <p className="text-muted-foreground max-w-2xl text-pretty">{guide.description}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center">
        {guide.installs.length > 1 ? (
          <InstallMenu installs={guide.installs} label={guide.installHeading} />
        ) : (
          guide.installs.map((install) => <InstallButton key={install.title} install={install} />)
        )}
      </div>
    </header>
  );
};

const tabClassName =
  "text-muted-foreground data-active:text-foreground dark:data-active:text-foreground h-auto flex-none rounded-none px-1 pt-0 pb-3 text-base font-normal";

const Step = ({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) => (
  <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3">
    <span className="bg-foreground text-background flex size-6 items-center justify-center rounded-full text-xs tabular-nums">
      {number}
    </span>
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-foreground leading-6 font-medium">{title}</h3>
      {children}
    </div>
  </li>
);

const StepBody = ({ step }: { step: InstallGuide["steps"][number] }) => (
  <>
    <p className="text-muted-foreground leading-relaxed text-pretty">
      <Inline text={step.text} />
    </p>
    {step.code && (
      <CodeSnippet
        text={step.code.text}
        label={step.code.label}
        wrap={step.code.language === "text"}
      />
    )}
  </>
);

const Picker = ({ installs }: { installs: InstallGuide["installs"] }) => (
  <Tabs defaultValue={installs[0]?.title} className="gap-4">
    {installs.length > 1 && (
      <TabsList className="h-auto max-w-full flex-wrap justify-start rounded-xl p-1">
        <TabsIndicator className="rounded-lg" />
        {installs.map((install) => (
          <TabsTrigger
            key={install.title}
            value={install.title}
            className="h-auto flex-none rounded-lg px-3 py-1.5"
          >
            {install.title}
          </TabsTrigger>
        ))}
      </TabsList>
    )}
    {installs.map((install) => (
      <TabsContent
        key={install.title}
        value={install.title}
        keepMounted
        className="flex flex-col gap-3"
      >
        <StepBody step={install} />
        {install.link !== undefined && (
          <div>
            <InstallButton install={install} />
          </div>
        )}
      </TabsContent>
    ))}
  </Tabs>
);

const Install = ({ guide }: { guide: InstallGuide }) => (
  <ol className="flex flex-col gap-8">
    <Step number={1} title={guide.installHeading}>
      <Picker installs={guide.installs} />
    </Step>
    {guide.steps.map((step, index) => (
      <Step key={step.title} number={index + 2} title={step.title}>
        <StepBody step={step} />
      </Step>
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

type GuideCard = NonNullable<InstallGuide["card"]>;

const CardRow = ({ row }: { row: GuideCard["rows"][number] }) => (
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

const Card = ({ card }: { card: GuideCard }) => (
  <div className="bg-muted rounded-xl border">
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

const AsideLink = ({ href, children }: { href: string; children: ReactNode }) => {
  const className = "hover:text-foreground underline-offset-4 transition-colors hover:underline";

  return href.startsWith("http") ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
};

const Shortcuts = ({ rows }: { rows: NonNullable<InstallGuide["shortcuts"]> }) => (
  <dl className="divide-y rounded-xl border text-sm">
    {rows.map((row) => (
      <div key={row.label} className="flex flex-wrap items-center gap-x-6 gap-y-1.5 px-4 py-3">
        <dt className="text-foreground flex-1">{row.label}</dt>
        <dd className="text-muted-foreground flex flex-wrap gap-1.5">
          {row.text ??
            (row.names ?? []).map((name) => (
              <kbd
                key={name}
                className="bg-muted text-foreground rounded px-1.5 py-0.5 font-sans text-xs"
              >
                {name}
              </kbd>
            ))}
        </dd>
      </div>
    ))}
  </dl>
);

const Questions = ({ faq }: { faq: InstallGuide["faq"] }) => (
  <div className="divide-y border-y">
    {faq.map((entry) => (
      <details key={entry.title} className="group">
        <summary className="focus-visible:ring-ring/50 flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-4 outline-none focus-visible:ring-3 [&::-webkit-details-marker]:hidden">
          <h3 id={slugifyHeading(entry.title)} className="text-foreground font-medium">
            {entry.title}
          </h3>
          <PlusIcon
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-out group-open:rotate-45"
          />
        </summary>
        <p className="text-muted-foreground max-w-2xl pb-5 leading-relaxed text-pretty">
          <Inline text={entry.text} />
        </p>
      </details>
    ))}
  </div>
);

const Aside = ({ guide }: { guide: InstallGuide }) => (
  <aside className="flex flex-col gap-6 text-sm lg:sticky lg:top-24 lg:self-start">
    <section className="overflow-hidden rounded-xl border">
      <h2 className="text-muted-foreground border-b px-4 py-2.5">{installSectionHeadings.aside}</h2>
      <ul className="divide-y">
        {guide.installs.map((install) => (
          <li key={install.title}>
            <InstallRow install={install} />
          </li>
        ))}
      </ul>
      {guide.address !== undefined && (
        <div className="bg-muted flex items-center gap-1 border-t py-1.5 pr-1.5 pl-4">
          <code className="text-foreground min-w-0 flex-1 truncate text-[0.8125rem]">
            {guide.address}
          </code>
          <CopyButton value={guide.address} label="Copy the server URL" size="icon-sm" />
        </div>
      )}
      <p className="text-muted-foreground bg-muted border-t px-4 py-2.5 text-xs text-pretty">
        {guide.installsNote}
      </p>
    </section>
    <section className="flex flex-col gap-1.5 px-1">
      <h2 className="text-muted-foreground">{installSectionHeadings.links}</h2>
      <ul className="flex flex-col gap-1.5">
        {guide.links.map((link) => (
          <li key={link.href} className="text-foreground">
            <AsideLink href={link.href}>{link.label}</AsideLink>
          </li>
        ))}
      </ul>
    </section>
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
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 p-6 select-text sm:p-8 lg:px-12 lg:py-16">
      <Listing guide={guide} />
      <section>
        <h2 id={slugifyHeading(guide.featuresHeading)} className="sr-only">
          {guide.featuresHeading}
        </h2>
        {showcase}
      </section>
      <Tabs defaultValue="overview" className="gap-10">
        <TabsList className="h-auto w-full justify-start rule-b gap-4 rounded-none bg-transparent p-0 sm:gap-6">
          <TabsIndicator className="bg-foreground top-auto -bottom-px h-0.5 rounded-none shadow-none" />
          <TabsTrigger value="overview" className={tabClassName}>
            {installSectionHeadings.overview}
          </TabsTrigger>
          <TabsTrigger value="install" className={tabClassName}>
            {installSectionHeadings.install}
          </TabsTrigger>
          <TabsTrigger value="permissions" className={tabClassName}>
            {installSectionHeadings.permissions}
          </TabsTrigger>
          <TabsTrigger value="faq" className={tabClassName}>
            {installSectionHeadings.faq}
          </TabsTrigger>
        </TabsList>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
          <div className="min-w-0">
            <TabsContent value="overview" keepMounted className="flex flex-col gap-12">
              <div className="text-foreground flex flex-col gap-4 leading-relaxed text-pretty">
                {guide.overview.map((paragraph) => (
                  <p key={paragraph}>
                    <Inline text={paragraph} />
                  </p>
                ))}
              </div>
              {guide.prompts && (
                <Section title={installSectionHeadings.prompts}>
                  <Prompts prompts={guide.prompts} />
                </Section>
              )}
              {guide.shortcuts && (
                <Section title={installSectionHeadings.shortcuts}>
                  <Shortcuts rows={guide.shortcuts} />
                </Section>
              )}
              {guide.card && (
                <Section title={guide.card.title}>
                  <Card card={guide.card} />
                </Section>
              )}
            </TabsContent>
            <TabsContent value="install" keepMounted>
              <h2 id={slugifyHeading(installSectionHeadings.install)} className="sr-only">
                {installSectionHeadings.install}
              </h2>
              <Install guide={guide} />
            </TabsContent>
            <TabsContent value="permissions" keepMounted className="flex flex-col gap-12">
              <Section title={installSectionHeadings.permissions}>
                <Entries items={guide.permissions} />
              </Section>
              <Section title={guide.guaranteesHeading}>
                <Entries items={guide.guarantees} />
              </Section>
            </TabsContent>
            <TabsContent value="faq" keepMounted>
              <h2 id={slugifyHeading(installSectionHeadings.faq)} className="sr-only">
                {installSectionHeadings.faq}
              </h2>
              <Questions faq={guide.faq} />
            </TabsContent>
          </div>
          <Aside guide={guide} />
        </div>
      </Tabs>
    </main>
  </>
);
