import "server-only";
import { del, put } from "@vercel/blob";

import { canonicalOrigin, getAuth } from "../auth/auth.ts";
import { readBody } from "../read-body.ts";
import { accountExists } from "../user/account-store.ts";
import { blobToken } from "./blob.ts";
import { signUploadGrant, verifyUploadGrant } from "./upload-token.ts";
import type { UploadGrant } from "./upload-token.ts";

const UPLOAD_WINDOW_MS = 15 * 60 * 1000;

/**
 * A URL that lets its holder PUT one file to one Blob key, of one type and up to one size, for
 * the next 15 minutes, with no session: so a plain `curl` from an agent's shell can upload. `owner`
 * is the account it is stored for, or null for a visitor.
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

const storeUpload = async (grant: UploadGrant, body: Buffer) => {
  await put(grant.pathname, body, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: false,
    cacheControlMaxAge: 31_536_000,
    contentType: grant.contentType,
    token: blobToken(),
  });
};

const removeUpload = async (pathname: string) => {
  await del(pathname, { token: blobToken() });
};

/**
 * Stores the file a signed upload URL grants, unless its account was deleted. The owner is looked up
 * again once the file is written, and a deleted account's file removed: the account's files are
 * swept again after its row goes, so one stored at any moment is found by one of the two. The first
 * lookup removes the file too, so sending it again finishes a removal that failed.
 */
export const acceptUpload = async (
  request: Request,
  { remove = removeUpload, store = storeUpload } = {},
) => {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const { secret } = await getAuth().$context;
  const grant = verifyUploadGrant(token, secret);

  if (!grant) {
    return answer(403, "This upload URL is invalid or has expired. Ask for new upload URLs.");
  }

  const refuseDeletedOwner = async () => {
    if (grant.owner === null || (await accountExists(grant.owner))) {
      return null;
    }

    await remove(grant.pathname);

    return answer(403, "The account this upload was for no longer exists.");
  };

  const refused = await refuseDeletedOwner();

  if (refused) {
    return refused;
  }

  const body = await readBody(request, grant.size);

  if (!body) {
    return answer(413, `This file may be at most ${grant.size} bytes.`);
  }

  try {
    await store(grant, body);
  } catch (error) {
    if (error instanceof Error && /already exists/iu.test(error.message)) {
      return answer(409, "This file is already uploaded. An uploaded file never changes.");
    }

    throw error;
  }

  return (await refuseDeletedOwner()) ?? new Response(null, { status: 204 });
};

/**
 * Receives one file a signed upload URL grants: the token names the Blob key, type and most
 * bytes, so the uploader needs no session, and a file once written is never replaced.
 */
export const receiveUpload = async (request: Request) => await acceptUpload(request);
