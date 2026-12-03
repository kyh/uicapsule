import "server-only";
import { ORPCError } from "@orpc/server";
import { del, list } from "@vercel/blob";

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

/** Every blob under `prefix/` with when it was uploaded, followed across pages. */
export const listBlobs = async (prefix: string) => {
  const token = blobToken();
  const blobs: { pathname: string; uploadedAt: Date }[] = [];

  const collect: (cursor: string | undefined) => Promise<void> = async (cursor) => {
    const page = await list({ cursor, prefix: `${prefix}/`, token });
    blobs.push(...page.blobs.map(({ pathname, uploadedAt }) => ({ pathname, uploadedAt })));

    if (page.hasMore) {
      await collect(page.cursor);
    }
  };

  await collect(undefined);

  return blobs;
};

/** The pathname of every blob under `prefix/`. */
export const listPathnames = async (prefix: string) => {
  const blobs = await listBlobs(prefix);

  return blobs.map((blob) => blob.pathname);
};

const DELETE_BATCH = 500;

/** Deletes the given blobs, a batch at a time. */
export const deletePathnames = async (pathnames: string[]) => {
  const token = blobToken();

  const step: (rest: string[]) => Promise<void> = async (rest) => {
    if (rest.length === 0) {
      return;
    }

    await del(rest.slice(0, DELETE_BATCH), { token });
    await step(rest.slice(DELETE_BATCH));
  };

  await step(pathnames);
};

/** Deletes every blob under `prefix/`. */
export const deletePrefix = async (prefix: string) => {
  await deletePathnames(await listPathnames(prefix));
};
