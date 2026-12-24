import "server-only";
import { ORPCError } from "@orpc/server";
import { del, list, put } from "@vercel/blob";

import { env } from "../env.ts";

const NOT_CONFIGURED = "File storage is not configured";

/** The Blob read-write token every account upload, listing and deletion uses. */
export const blobToken = () => {
  const token = env.BLOB_READ_WRITE_TOKEN;

  if (token === undefined) {
    throw new ORPCError("SERVICE_UNAVAILABLE", { message: NOT_CONFIGURED });
  }

  return token;
};

/** The public origin Blob keys resolve against. */
export const assetsUrl = () => {
  const url = env.NEXT_PUBLIC_ASSETS_URL;

  if (url === undefined) {
    throw new ORPCError("SERVICE_UNAVAILABLE", { message: NOT_CONFIGURED });
  }

  return url;
};

/** The pathname of every blob under `prefix/`, followed across pages. */
export const listPathnames = async (prefix: string) => {
  const token = blobToken();
  const pathnames: string[] = [];

  const collect: (cursor: string | undefined) => Promise<void> = async (cursor) => {
    const page = await list({ cursor, prefix: `${prefix}/`, token });
    pathnames.push(...page.blobs.map((blob) => blob.pathname));

    if (page.hasMore) {
      await collect(page.cursor);
    }
  };

  await collect(undefined);

  return pathnames;
};

/** Deletes every blob under `prefix/`, and returns the pathnames it deleted. */
export const deletePrefix = async (prefix: string) => {
  const pathnames = await listPathnames(prefix);

  if (pathnames.length > 0) {
    await del(pathnames, { token: blobToken() });
  }

  return pathnames;
};

/**
 * Writes one file the server fetched itself, never replacing one already there. A stream goes up
 * in parts as it arrives, so a file of any size never sits in memory whole.
 */
export const putFile = async (
  pathname: string,
  body: Buffer | ReadableStream<Uint8Array>,
  contentType: string,
) => {
  await put(pathname, body, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: false,
    cacheControlMaxAge: 31_536_000,
    contentType,
    multipart: !Buffer.isBuffer(body),
    token: blobToken(),
  });
};
