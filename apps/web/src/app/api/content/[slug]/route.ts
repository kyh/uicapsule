import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { getSourceFiles, getSourceSlugs } from "#/lib/content/content-data.ts";

export const generateStaticParams = async () => {
  const slugs = await getSourceSlugs();

  return slugs.map((slug) => ({ slug }));
};

export const GET = async (_: NextRequest, { params }: RouteContext<"/api/content/[slug]">) => {
  const { slug } = await params;

  const sourceFiles = await getSourceFiles(slug);

  if (!sourceFiles) {
    return NextResponse.json({ error: `Component not found: ${slug}` }, { status: 404 });
  }

  return NextResponse.json(sourceFiles);
};
