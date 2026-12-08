import { JsonLd } from "#/components/json-ld.tsx";
import {
  canonicalAlternates,
  pageOpenGraph,
  pageTwitter,
  shareCardImage,
} from "#/lib/agent/page-metadata.ts";
import { aboutPage } from "#/lib/agent/site-pages.ts";
import { buildProsePageGraph } from "#/lib/agent/structured-data.ts";

import { ProsePageView } from "../_components/prose-page.tsx";
import { Signature } from "../_components/signature.tsx";

import type { Metadata } from "next";

const image = shareCardImage(aboutPage.path, aboutPage.title);

export const metadata: Metadata = {
  alternates: canonicalAlternates(aboutPage.path),
  description: aboutPage.description,
  openGraph: pageOpenGraph(aboutPage.path, {
    description: aboutPage.description,
    image,
    title: aboutPage.title,
  }),
  title: aboutPage.title,
  twitter: pageTwitter({ description: aboutPage.description, image, title: aboutPage.title }),
};

const Page = () => (
  <>
    <JsonLd node={buildProsePageGraph(aboutPage)} />
    <ProsePageView page={aboutPage}>
      <Signature className="text-muted-foreground mt-5 w-36" />
    </ProsePageView>
  </>
);

export default Page;
