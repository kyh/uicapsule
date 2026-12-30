import type { NextRequest } from "next/server";
import { framedComponent } from "@repo/service/reference/preview-key";

import { assetUrl } from "#/lib/assets.ts";
import { previewNotFound, renderComponentShell } from "#/lib/references/preview-shell.ts";

export const GET = async (
  request: NextRequest,
  { params }: RouteContext<"/preview-frame/u/[user]/[slug]">,
) => {
  const { slug, user } = await params;
  const component = await framedComponent(user, slug, request.nextUrl.searchParams.get("key"));

  if (!component) {
    return previewNotFound();
  }

  const { body, headers } = renderComponentShell({
    entry: assetUrl(component.bundleKey),
    name: component.name,
    shellOrigin: request.nextUrl.origin,
  });

  return new Response(body, {
    headers:
      component.visibility === "private"
        ? { ...headers, "Cache-Control": "private, no-store" }
        : headers,
  });
};
