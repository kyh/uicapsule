import type {
  BreadcrumbList,
  CollectionPage,
  Graph,
  Organization,
  QuantitativeValue,
  SoftwareApplication,
  SoftwareSourceCode,
  VideoObject,
  WebPage,
  WebSite,
} from "schema-dts";

import { siteConfig } from "#/lib/site-config.ts";

import { absoluteUrl } from "./markdown.ts";
import { siteSummary } from "./site-overview.ts";

import type { ContentComponentSummary } from "#/lib/content/content-schema.ts";
import type { SocialVideo } from "#/lib/content/social-video.ts";
import type { ProsePage } from "./site-pages.ts";

const ORGANIZATION_ID = `${siteConfig.url}/#organization`;
const WEBSITE_ID = `${siteConfig.url}/#website`;
const APPLICATION_ID = `${siteConfig.url}/#application`;

const pixels = (value: number) =>
  ({ "@type": "QuantitativeValue", unitCode: "E37", value }) satisfies QuantitativeValue;

const buildOrganization = () =>
  ({
    "@id": ORGANIZATION_ID,
    "@type": "Organization",
    alternateName: siteConfig.shortName,
    contactPoint: [
      {
        "@type": "ContactPoint",
        availableLanguage: ["en"],
        contactType: "customer support",
        email: siteConfig.email,
        url: absoluteUrl("/contact"),
      },
      {
        "@type": "ContactPoint",
        availableLanguage: ["en"],
        contactType: "technical support",
        email: siteConfig.email,
        url: `${siteConfig.repository}/issues`,
      },
    ],
    description: siteSummary,
    email: siteConfig.email,
    founder: {
      "@type": "Person",
      name: siteConfig.author.name,
      url: siteConfig.author.url,
    },
    logo: {
      "@type": "ImageObject",
      height: pixels(96),
      url: `${siteConfig.url}/favicon/favicon-96x96.png`,
      width: pixels(96),
    },
    name: siteConfig.name,
    sameAs: siteConfig.sameAs,
    url: siteConfig.url,
  }) satisfies Organization;

const buildWebSite = () =>
  ({
    "@id": WEBSITE_ID,
    "@type": "WebSite",
    description: siteConfig.description,
    inLanguage: "en-US",
    name: siteConfig.name,
    publisher: { "@id": ORGANIZATION_ID },
    url: siteConfig.url,
  }) satisfies WebSite;

const buildSoftwareApplication = (componentCount: number) =>
  ({
    "@id": APPLICATION_ID,
    "@type": "SoftwareApplication",
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: "UI design for AI agents",
    description: siteSummary,
    featureList: [
      "Skills that teach an agent the language of good UI, over MCP",
      `${componentCount} live, self-contained React components`,
      "shadcn registry install for every component",
      "Full source and dependency list per component",
      "Your own saved screenshots and videos as references for your agent",
      "Markdown representation of every page via Accept: text/markdown",
    ],
    isAccessibleForFree: true,
    license: "https://opensource.org/licenses/MIT",
    name: siteConfig.name,
    offers: {
      "@type": "Offer",
      availability: "https://schema.org/InStock",
      price: "0",
      priceCurrency: "USD",
    },
    operatingSystem: "Any",
    publisher: { "@id": ORGANIZATION_ID },
    softwareRequirements: "React 19, Tailwind CSS 4",
    url: siteConfig.url,
  }) satisfies SoftwareApplication;

const componentUrl = (slug: string) => absoluteUrl(`/ui/${slug}`);

const buildCollectionPage = (components: ContentComponentSummary[], video?: SocialVideo) => {
  const page = {
    "@id": `${siteConfig.url}/#webpage`,
    "@type": "CollectionPage",
    about: { "@id": APPLICATION_ID },
    description: siteSummary,
    inLanguage: "en-US",
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: components.map((component, index) => ({
        "@type": "ListItem",
        name: component.name,
        position: index + 1,
        url: componentUrl(component.slug),
      })),
      numberOfItems: components.length,
    },
    name: `${siteConfig.name} — ${siteConfig.tagline}`,
    url: siteConfig.url,
  } satisfies CollectionPage;

  return video
    ? ({ ...page, video: { "@id": `${siteConfig.url}/#video` } } satisfies CollectionPage)
    : page;
};

const isoDuration = (seconds: number) => `PT${Math.max(1, Math.round(seconds))}S`;

const buildVideoObject = (video: SocialVideo, pageUrl: string) =>
  ({
    "@id": `${pageUrl}#video`,
    "@type": "VideoObject",
    contentUrl: video.contentUrl,
    description: video.description,
    duration: isoDuration(video.duration),
    encodingFormat: "video/mp4",
    height: pixels(video.height),
    name: video.name,
    publisher: { "@id": ORGANIZATION_ID },
    thumbnailUrl: video.thumbnailUrl,
    uploadDate: video.uploadDate,
    width: pixels(video.width),
  }) satisfies VideoObject;

/**
 * The home page's graph. Its `Organization` is the identity every node in every
 * graph points back at, and deliberately has no `address`: UICapsule is a
 * personal open-source project with no business premises, and inventing a
 * PostalAddress to satisfy a validator would be worse than omitting one.
 * `contactPoint` carries the real, already-published address. Its
 * `SoftwareApplication` is the site as the thing an agent would recommend:
 * free, MIT, no account, installable through the shadcn CLI. A video's
 * `duration` is ISO 8601 whole seconds, never `PT0S`.
 */
export const buildHomeGraph = (components: ContentComponentSummary[], video?: SocialVideo) =>
  ({
    "@context": "https://schema.org",
    "@graph": [
      buildOrganization(),
      buildWebSite(),
      buildSoftwareApplication(components.length),
      buildCollectionPage(components, video),
      ...(video ? [buildVideoObject(video, `${siteConfig.url}/`)] : []),
    ],
  }) satisfies Graph;

const buildSoftwareSourceCode = (component: ContentComponentSummary, video?: SocialVideo) => {
  const source = {
    "@id": `${componentUrl(component.slug)}#component`,
    "@type": "SoftwareSourceCode",
    author: (
      component.authors ?? [{ name: siteConfig.author.name, url: siteConfig.author.url }]
    ).map((author) => ({ "@type": "Person", name: author.name, url: author.url })),
    codeRepository: siteConfig.repository,
    dateCreated: component.addedAt,
    description: component.description,
    isAccessibleForFree: true,
    isPartOf: { "@id": WEBSITE_ID },
    keywords: (component.tags ?? []).join(", ") || undefined,
    license: "https://opensource.org/licenses/MIT",
    name: component.name,
    programmingLanguage: "TypeScript",
    publisher: { "@id": ORGANIZATION_ID },
    runtimePlatform: "React",
    url: componentUrl(component.slug),
  } satisfies SoftwareSourceCode;

  return video
    ? ({
        ...source,
        image: video.thumbnailUrl,
        video: { "@id": `${componentUrl(component.slug)}#video` },
      } satisfies SoftwareSourceCode)
    : source;
};

const buildComponentBreadcrumb = (component: ContentComponentSummary) =>
  ({
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", item: siteConfig.url, name: siteConfig.name, position: 1 },
      {
        "@type": "ListItem",
        item: componentUrl(component.slug),
        name: component.name,
        position: 2,
      },
    ],
  }) satisfies BreadcrumbList;

/** With a video, the source code points at its cover as `video` and `image`. */
export const buildComponentGraph = (component: ContentComponentSummary, video?: SocialVideo) =>
  ({
    "@context": "https://schema.org",
    "@graph": [
      buildOrganization(),
      buildSoftwareSourceCode(component, video),
      buildComponentBreadcrumb(component),
      ...(video ? [buildVideoObject(video, componentUrl(component.slug))] : []),
    ],
  }) satisfies Graph;

const buildWebPage = (page: ProsePage) =>
  ({
    "@id": `${absoluteUrl(page.path)}#webpage`,
    "@type": "WebPage",
    about: { "@id": ORGANIZATION_ID },
    description: page.description,
    headline: page.heading,
    inLanguage: "en-US",
    isPartOf: { "@id": WEBSITE_ID },
    name: page.title,
    url: absoluteUrl(page.path),
  }) satisfies WebPage;

export const buildProsePageGraph = (page: ProsePage) =>
  ({
    "@context": "https://schema.org",
    "@graph": [buildOrganization(), buildWebPage(page)],
  }) satisfies Graph;

/**
 * `JSON.stringify` output is dropped into a `<script>` body, so any `<` that
 * could start a `</script>` has to be escaped. `<` is valid inside a JSON
 * string and parses back to `<`.
 */
export const serializeJsonLd = (node: Graph) => JSON.stringify(node).replaceAll("<", "\\u003c");
