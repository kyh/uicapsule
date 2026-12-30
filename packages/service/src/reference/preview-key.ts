import "server-only";
import {
  componentFramePath,
  componentSlugSchema,
  handleSchema,
} from "@repo/contract/reference/component-schema";
import type { Visibility } from "@repo/contract/visibility";
import { createHmac, timingSafeEqual } from "node:crypto";

import { canonicalOrigin, getAuth } from "../auth/auth.ts";
import { env } from "../env.ts";
import { findPublishedComponent } from "./component-store.ts";

const keyOf = async (componentId: string) => {
  const { secret } = await getAuth().$context;

  return createHmac("sha256", `preview:${secret}`).update(componentId).digest("base64url");
};

const isPreviewKey = async (componentId: string, key: string | null) => {
  if (key === null || key === "") {
    return false;
  }

  const expected = Buffer.from(await keyOf(componentId));
  const actual = Buffer.from(key);

  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const previewOrigin = () => env.NEXT_PUBLIC_PREVIEW_URL ?? canonicalOrigin();

/**
 * A component's preview frame URL. A private one carries a key only its owner is handed, the way a
 * private CodePen carries a token: anyone with the link can open it, nobody can find it.
 */
export const previewUrl = async (
  component: { id: string; visibility: Visibility },
  handle: string,
  slug: string,
) => {
  const url = new URL(componentFramePath(handle, slug), previewOrigin());

  if (component.visibility === "private") {
    url.searchParams.set("key", await keyOf(component.id));
  }

  return url.href;
};

/**
 * The component a preview frame at `/preview-frame/u/<handle>/<slug>` shows, or null: a public
 * one to anyone, a private one only with the `key` its owner's link carries. `bundleKey` is its
 * Blob key prefix, to resolve against the assets store's public URL.
 */
export const framedComponent = async (handle: string, slug: string, key: string | null) => {
  const user = handleSchema.safeParse(handle);
  const name = componentSlugSchema.safeParse(slug);

  const found =
    user.success && name.success ? await findPublishedComponent(user.data, name.data) : undefined;

  if (!found) {
    return null;
  }

  if (found.visibility === "private" && !(await isPreviewKey(found.id, key))) {
    return null;
  }

  return { bundleKey: found.bundleKey, name: found.name, visibility: found.visibility };
};
