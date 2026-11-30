import "server-only";
import { componentFramePath } from "@repo/contract/component/component-schema";
import { createHmac, timingSafeEqual } from "node:crypto";

import { auth, canonicalOrigin } from "../auth/auth";

const keyOf = async (componentId: string) => {
  const { secret } = await auth.$context;

  return createHmac("sha256", `preview:${secret}`).update(componentId).digest("base64url");
};

/** Whether `key` is the one a private component's preview link carries. */
export const isPreviewKey = async (componentId: string, key: string | null) => {
  if (key === null || key === "") {
    return false;
  }

  const expected = Buffer.from(await keyOf(componentId));
  const actual = Buffer.from(key);

  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const previewOrigin = () => {
  const url = process.env.NEXT_PUBLIC_PREVIEW_URL;

  return url === undefined || url === "" ? canonicalOrigin() : url;
};

/**
 * A component's preview frame URL. A private one carries a key only its owner is handed, the way a
 * private CodePen carries a token: anyone with the link can open it, nobody can find it.
 */
export const previewUrl = async (
  component: { id: string; visibility: "private" | "public" },
  handle: string,
  slug: string,
) => {
  const url = new URL(componentFramePath(handle, slug), previewOrigin());

  if (component.visibility === "private") {
    url.searchParams.set("key", await keyOf(component.id));
  }

  return url.href;
};
