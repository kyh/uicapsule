import "server-only";
import { put } from "@vercel/blob";

import { canonicalOrigin, getAuth } from "../auth/auth.ts";
import { readBody } from "../read-body.ts";
import { blobToken } from "./blob.ts";
import { signUploadGrant, verifyUploadGrant } from "./upload-token.ts";
import type { UploadGrant } from "./upload-token.ts";

const UPLOAD_WINDOW_MS = 15 * 60 * 1000;

/**
 * A URL that lets its holder PUT one file to one Blob key, of one type and up to one size, for
 * the next 15 minutes, with no session: so a plain `curl` from an agent's shell can upload.
 */
export const signedUploadUrl = async (grant: Omit<UploadGrant, "expiresAt">) => {
  const { secret } = await getAuth().$context;
  const token = signUploadGrant({ ...grant, expiresAt: Date.now() + UPLOAD_WINDOW_MS }, secret);
  const url = new URL("/api/upload", canonicalOrigin());
  url.searchParams.set("token", token);

  return url.href;
};

const answer = (status: number, message: string) =>
  Response.json({ error: message }, { headers: { "Cache-Control": "no-store" }, status });

/**
 * Receives one file a signed upload URL grants: the token names the Blob key, type and most
 * bytes, so the uploader needs no session, and a file once written is never replaced.
 */
export const receiveUpload = async (request: Request) => {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const { secret } = await getAuth().$context;
  const grant = verifyUploadGrant(token, secret);

  if (!grant) {
    return answer(403, "This upload URL is invalid or has expired. Ask for new upload URLs.");
  }

  const body = await readBody(request, grant.size);

  if (!body) {
    return answer(413, `This file may be at most ${grant.size} bytes.`);
  }

  try {
    await put(grant.pathname, body, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: false,
      cacheControlMaxAge: 31_536_000,
      contentType: grant.contentType,
      token: blobToken(),
    });
  } catch (error) {
    if (error instanceof Error && /already exists/iu.test(error.message)) {
      return answer(409, "This file is already uploaded. An uploaded file never changes.");
    }

    throw error;
  }

  return new Response(null, { status: 204 });
};
