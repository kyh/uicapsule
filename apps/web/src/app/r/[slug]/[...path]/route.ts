import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { getUpstreamItem, getUpstreamListing } from "#/lib/references/component-data.ts";

const LISTING = /^(?<registry>[^/]+)\/registry$/u;

const notFound = (path: string) =>
  NextResponse.json({ error: `No such item: ${path}` }, { status: 404 });

/**
 * `/r/<slug>/<registry>/<item>.json` installs one item of an `upstream` component, and
 * `/r/<slug>/<registry>/registry.json` lists that registry. Both come from our backup of the author's
 * repository; a registry that isn't on GitHub has none, so those point at the author.
 */
export const GET = async (_: NextRequest, { params }: RouteContext<"/r/[slug]/[...path]">) => {
  const { path, slug } = await params;
  const file = path.join("/");

  if (!file.endsWith(".json")) {
    return NextResponse.json({ error: "Item must end with .json" }, { status: 400 });
  }

  const name = file.slice(0, -".json".length);
  const registry = LISTING.exec(name)?.groups?.registry;

  if (registry !== undefined) {
    const listing = await getUpstreamListing(slug, registry);

    return listing === null ? notFound(file) : NextResponse.redirect(listing);
  }

  const item = await getUpstreamItem(slug, name);

  return item ? NextResponse.json(item) : notFound(file);
};
