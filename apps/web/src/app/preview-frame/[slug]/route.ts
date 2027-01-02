import type { NextRequest } from "next/server";

import {
  getAllComponents,
  getLocalSlugs,
  getStoredBundle,
} from "#/lib/references/component-data.ts";
import {
  previewNotFound,
  previewShellHeaders,
  renderComponentShell,
  renderPreviewShell,
} from "#/lib/references/preview-shell.ts";
import { isDevelopment } from "#/lib/env.ts";

export const generateStaticParams = async () => {
  const slugs = await getLocalSlugs();

  return slugs.map((slug) => ({ slug }));
};

export const GET = async (_: NextRequest, { params }: RouteContext<"/preview-frame/[slug]">) => {
  const { slug } = await params;
  const all = await getAllComponents();
  const component = all.find((entry) => entry.slug === slug);

  if (component?.type !== "local") {
    return previewNotFound();
  }

  const { builtOn, name } = component;
  const entry = builtOn ? await getStoredBundle(slug) : null;

  const document =
    entry === null
      ? renderPreviewShell({ dev: isDevelopment, name, slug })
      : renderComponentShell({ entry, name, shellOrigin: "" }).body;

  return new Response(document, { headers: previewShellHeaders });
};
