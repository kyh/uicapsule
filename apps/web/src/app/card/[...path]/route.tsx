import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { sharePages } from "#/lib/agent/site-pages.ts";
import { assetUrl } from "#/lib/assets.ts";
import { getAllComponents } from "#/lib/references/component-data.ts";
import { coverStillKey } from "#/lib/references/component-schema.ts";
import { readStill, renderShareCard } from "#/lib/og/share-card.tsx";
import { coverMediaFor } from "#/lib/references/social-video.ts";

/**
 * `/card<path>`: the share card for the page at `<path>`, named in its
 * og:image / twitter:image by `shareCardImage`. Every card prerenders: one per
 * page in `sharePages` and one per component. The home page keeps `ogImage`.
 */

export const generateStaticParams = async () => {
  const components = await getAllComponents();

  return [
    ...sharePages.map((page) => ({ path: page.path.split("/").filter(Boolean) })),
    ...components.map((component) => ({ path: ["ui", component.slug] })),
  ];
};

const cardFor = async (pagePath: string) => {
  const page = sharePages.find((candidate) => candidate.path === pagePath);

  if (page) {
    return renderShareCard(page);
  }

  const components = await getAllComponents();
  const component = components.find((candidate) => `/ui/${candidate.slug}` === pagePath);

  if (!component) {
    return null;
  }

  const media = coverMediaFor(component);

  return renderShareCard({
    description: component.description,
    path: pagePath,
    still: media ? await readStill(assetUrl(coverStillKey(media.cover))) : undefined,
    title: component.name,
  });
};

export const GET = async (_: NextRequest, { params }: RouteContext<"/card/[...path]">) => {
  const { path } = await params;
  const card = await cardFor(`/${path.join("/")}`);

  if (!card) {
    return NextResponse.json({ error: "No share card for this path" }, { status: 404 });
  }

  return card;
};
