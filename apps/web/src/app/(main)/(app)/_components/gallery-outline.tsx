import Link from "next/link";
import { contentElements, contentStyles } from "#/lib/content/content-categories.ts";

import { JsonLd } from "#/components/json-ld.tsx";
import {
  agentEndpoints,
  siteIntroParagraphs,
  siteUsageParagraphs,
  whenToUse,
} from "#/lib/agent/site-overview.ts";
import { rendersOutsideRouter } from "#/lib/agent/site-pages.ts";
import { buildHomeGraph } from "#/lib/agent/structured-data.ts";
import { getAllContent } from "#/lib/content/content-data.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { homeVideo } from "#/lib/content/social-video.ts";

import type { ContentFilter } from "#/lib/content/content-categories.ts";
import type { ProseListItem } from "#/lib/agent/site-pages.ts";

const filterItems = (filters: ContentFilter[], key: string) =>
  filters.map((filter) => ({ href: `/?${key}=${filter.slug}`, label: filter.name }));

const OutlineLink = ({ item }: { item: ProseListItem }) => {
  if (item.href === undefined || item.href === "") {
    return item.label;
  }

  if (rendersOutsideRouter(item.href)) {
    return <a href={item.href}>{item.label}</a>;
  }

  return <Link href={item.href}>{item.label}</Link>;
};

const OutlineList = ({ items }: { items: ProseListItem[] }) => (
  <ul>
    {items.map((item) => (
      <li key={`${item.label}-${item.href ?? ""}`}>
        <OutlineLink item={item} />
        {item.text !== undefined && item.text !== "" ? ` — ${item.text}` : null}
      </li>
    ))}
  </ul>
);

export const GalleryOutline = async () => {
  const components = await getAllContent();

  return (
    <section aria-labelledby="gallery-outline-heading" className="sr-only">
      <h2 id="gallery-outline-heading">{`${siteConfig.name} — ${siteConfig.description}`}</h2>
      {siteIntroParagraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}

      <h3>When to use this</h3>
      <OutlineList items={whenToUse} />

      <h3>How to use it</h3>
      {siteUsageParagraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}

      <h3>Machine-readable endpoints</h3>
      <OutlineList items={agentEndpoints} />

      <h3>Browse by element</h3>
      <OutlineList items={filterItems(contentElements, "element")} />

      <h3>Browse by style</h3>
      <OutlineList items={filterItems(contentStyles, "style")} />

      <h3>All {components.length} components</h3>
      <ul>
        {components.map((component) => (
          <li key={component.slug}>
            <Link href={`/ui/${component.slug}`}>{component.name}</Link>
            {` — ${component.description}`}
            {(component.tags ?? []).length > 0
              ? ` Tags: ${(component.tags ?? []).join(", ")}.`
              : null}
          </li>
        ))}
      </ul>

      <h3>More about {siteConfig.name}</h3>
      <OutlineList
        items={[
          { href: "/about", label: "About", text: "what this is and how to install a component" },
          { href: "/contact", label: "Contact", text: "email and GitHub issues" },
          { href: "/privacy", label: "Privacy Policy", text: "what is collected and your rights" },
          { href: "/terms", label: "Terms of Use", text: "the terms for using the site" },
        ]}
      />
    </section>
  );
};

export const GalleryStructuredData = async () => (
  <JsonLd node={buildHomeGraph(await getAllContent(), homeVideo)} />
);
