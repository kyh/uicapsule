import { JsonLd } from "#/components/json-ld.tsx";
import {
  canonicalAlternates,
  pageOpenGraph,
  pageTwitter,
  shareCardImage,
} from "#/lib/agent/page-metadata.ts";
import { termsPage } from "#/lib/agent/site-pages.ts";
import { buildProsePageGraph } from "#/lib/agent/structured-data.ts";

import { ProsePageView } from "../_components/prose-page.tsx";

import type { Metadata } from "next";

const image = shareCardImage(termsPage.path, termsPage.title);

export const metadata: Metadata = {
  alternates: canonicalAlternates(termsPage.path),
  description: termsPage.description,
  openGraph: pageOpenGraph(termsPage.path, {
    description: termsPage.description,
    image,
    title: termsPage.title,
  }),
  title: termsPage.title,
  twitter: pageTwitter({ description: termsPage.description, image, title: termsPage.title }),
};

const Page = () => (
  <>
    <JsonLd node={buildProsePageGraph(termsPage)} />
    <ProsePageView page={termsPage} />
  </>
);

export default Page;
