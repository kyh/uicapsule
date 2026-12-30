import {
  canonicalAlternates,
  ogVideo,
  pageOpenGraph,
  pageTwitter,
} from "#/lib/agent/page-metadata.ts";
import { getGalleryCards } from "#/lib/content/content-data.ts";
import { homeVideo, ogImage } from "#/lib/content/social-video.ts";
import { Gallery } from "./_components/gallery.tsx";
import { Hero } from "./_components/hero.tsx";
import { GalleryOutline, GalleryStructuredData } from "./_components/gallery-outline.tsx";

import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: canonicalAlternates("/"),
  openGraph: pageOpenGraph("/", {
    image: ogImage,
    videos: ogVideo(homeVideo.contentUrl, homeVideo.width, homeVideo.height),
  }),
  twitter: pageTwitter({ image: ogImage }),
};

const Page = async () => {
  const cards = await getGalleryCards();

  return (
    <main>
      <GalleryStructuredData />
      <Hero count={cards.length} />
      <GalleryOutline />
      <Gallery cards={cards} />
    </main>
  );
};

export default Page;
