import { JsonLd } from "#/components/json-ld.tsx";
import {
  canonicalAlternates,
  pageOpenGraph,
  pageTwitter,
  shareCardImage,
} from "#/lib/agent/page-metadata.ts";
import { contactPage } from "#/lib/agent/site-pages.ts";
import { buildProsePageGraph } from "#/lib/agent/structured-data.ts";

import { ProsePageView } from "../_components/prose-page.tsx";

import type { Metadata } from "next";

const image = shareCardImage(contactPage.path, contactPage.title);

export const metadata: Metadata = {
  alternates: canonicalAlternates(contactPage.path),
  description: contactPage.description,
  openGraph: pageOpenGraph(contactPage.path, {
    description: contactPage.description,
    image,
    title: contactPage.title,
  }),
  title: contactPage.title,
  twitter: pageTwitter({ description: contactPage.description, image, title: contactPage.title }),
};

const Page = () => (
  <>
    <JsonLd node={buildProsePageGraph(contactPage)} />
    <ProsePageView page={contactPage} />
  </>
);

export default Page;
