import type { NextRequest } from "next/server";
import { componentSlugSchema, handleSchema } from "@repo/contract/component/component-schema";
import { findPublishedComponent } from "@repo/service/component/component-store";
import { isPreviewKey } from "@repo/service/component/preview-key";

import { assetUrl } from "#/lib/assets.ts";
import { previewNotFound, renderComponentShell } from "#/lib/content/preview-shell.ts";

export const GET = async (
  request: NextRequest,
  { params }: RouteContext<"/preview-frame/u/[user]/[slug]">,
) => {
  const { slug, user } = await params;
  const handle = handleSchema.safeParse(user);
  const name = componentSlugSchema.safeParse(slug);

  const component =
    handle.success && name.success
      ? await findPublishedComponent(handle.data, name.data)
      : undefined;

  const visible =
    component !== undefined &&
    (component.visibility === "public" ||
      (await isPreviewKey(component.id, request.nextUrl.searchParams.get("key"))));

  if (!component || !visible) {
    return previewNotFound();
  }

  const { body, headers } = renderComponentShell({
    entry: assetUrl(component.buildKey),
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
