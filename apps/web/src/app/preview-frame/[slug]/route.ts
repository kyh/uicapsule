import type { NextRequest } from "next/server";

import { getAllBuilds, getLocalSlugs } from "#/lib/builds/build-data.ts";
import {
  previewNotFound,
  previewShellHeaders,
  renderPreviewShell,
} from "#/lib/builds/preview-shell.ts";
import { isDevelopment } from "#/lib/env.ts";

export const generateStaticParams = async () => {
  const slugs = await getLocalSlugs();

  return slugs.map((slug) => ({ slug }));
};

export const GET = async (_: NextRequest, { params }: RouteContext<"/preview-frame/[slug]">) => {
  const { slug } = await params;
  const all = await getAllBuilds();
  const component = all.find((entry) => entry.slug === slug && entry.type === "local");

  if (!component) {
    return previewNotFound();
  }

  return new Response(renderPreviewShell({ dev: isDevelopment, name: component.name, slug }), {
    headers: previewShellHeaders,
  });
};
