import "server-only";
import { ORPCError } from "@orpc/server";
import { del, list, put } from "@vercel/blob";

import { env } from "../env.ts";

const NOT_CONFIGURED = "File storage is not configured";

/**
 * Throws where no Blob store is set up. Calls pass no token: `@vercel/blob` finds the credential
 * itself, so a cloud session's short-lived one works as well as `BLOB_READ_WRITE_TOKEN`.
 */
export const requireBlob = () => {
  if (env.BLOB_READ_WRITE_TOKEN === undefined) {
    throw new ORPCError("SERVICE_UNAVAILABLE", { message: NOT_CONFIGURED });
  }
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
  requireBlob();
  const pathnames: string[] = [];

  const collect: (cursor: string | undefined) => Promise<void> = async (cursor) => {
    const page = await list({ cursor, prefix: `${prefix}/` });
    pathnames.push(...page.blobs.map((blob) => blob.pathname));

    if (page.hasMore) {
      await collect(page.cursor);
    }
  };

  await collect(undefined);

  return pathnames;
};

/**
 * Deletes every blob under `prefix/`, and returns the pathnames it deleted. Outside production a
 * missing Blob token means nothing was ever uploaded, so there is nothing to delete; in production
 * it throws, which keeps a caller from orphaning files.
 */
export const deletePrefix = async (prefix: string) => {
  if (env.BLOB_READ_WRITE_TOKEN === undefined && env.NODE_ENV !== "production") {
    return [];
  }

  const pathnames = await listPathnames(prefix);

  if (pathnames.length > 0) {
    await del(pathnames);
  }

  return pathnames;
};

/**
 * Writes one file the server fetched itself. It replaces a file already there, since only an import
 * run again after it was cut off writes one twice. A stream goes up in parts as it arrives, so a
 * file of any size never sits in memory whole.
 */
export const putFile = async (
  pathname: string,
  body: Buffer | ReadableStream<Uint8Array>,
  contentType: string,
) => {
  requireBlob();
  await put(pathname, body, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 31_536_000,
    contentType,
    multipart: !Buffer.isBuffer(body),
  });
};
