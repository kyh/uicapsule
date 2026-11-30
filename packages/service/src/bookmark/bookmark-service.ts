import "server-only";
import {
  BOOKMARK_MAX_COUNT,
  bookmarkContentType,
  bookmarkFileKey,
  bookmarkKey,
  newBookmarkId,
} from "@repo/contract/bookmark/bookmark-schema";
import type {
  CreateBookmarkInput,
  PrepareBookmarkInput,
} from "@repo/contract/bookmark/bookmark-schema";
import { ORPCError } from "@orpc/server";

import { assetsUrl, deletePrefix, listPathnames } from "../storage/blob";
import { signedUploadUrl } from "../storage/upload";
import {
  countBookmarks,
  deleteOwnBookmark,
  findOwnBookmark,
  insertBookmark,
  listOwnBookmarks,
} from "./bookmark-store";
import type { BookmarkRow } from "./bookmark-store";

/** Whose bookmarks: the signed-in account, from a session or an MCP access token. */
export interface Owner {
  id: string;
}

const contentTypeOf = (name: string) => bookmarkContentType(name) ?? "application/octet-stream";

const view = (row: BookmarkRow) => {
  const base = assetsUrl();

  return {
    createdAt: row.createdAt,
    description: row.description,
    files: row.files.map((name) => ({
      contentType: contentTypeOf(name),
      name,
      url: `${base}/${bookmarkFileKey(row.userId, row.id, name)}`,
    })),
    html: row.html,
    id: row.id,
    name: row.name,
    pageUrl: row.pageUrl,
    references: row.references,
    selector: row.selector,
  };
};

const notFound = (id: string) =>
  new ORPCError("NOT_FOUND", { message: `No bookmark ${id} on this account` });

/** Starts a save: checks the quota, then hands out an id and a signed upload URL per file. */
export const prepareBookmark = async (owner: Owner, input: PrepareBookmarkInput) => {
  if ((await countBookmarks(owner.id)) >= BOOKMARK_MAX_COUNT) {
    throw new ORPCError("FORBIDDEN", {
      message: `An account can keep up to ${BOOKMARK_MAX_COUNT} bookmarks. Delete some first.`,
    });
  }

  const id = newBookmarkId();

  const uploads = await Promise.all(
    input.files.map(async ({ name, size }) => {
      const contentType = contentTypeOf(name);
      const pathname = bookmarkFileKey(owner.id, id, name);

      return { contentType, name, url: await signedUploadUrl({ contentType, pathname, size }) };
    }),
  );

  return { id, uploads };
};

/** Saves a capture once every file it names is uploaded under its id. */
export const createBookmark = async (owner: Owner, input: CreateBookmarkInput) => {
  const prefix = bookmarkKey(owner.id, input.id);
  const stored = new Set(await listPathnames(prefix));
  const missing = input.files.filter((name) => !stored.has(`${prefix}/${name}`));

  if (missing.length > 0) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: `Upload these files first: ${missing.join(", ")}`,
    });
  }

  if (await findOwnBookmark(owner.id, input.id)) {
    throw new ORPCError("CONFLICT", { message: "This bookmark is already saved" });
  }

  const row = await insertBookmark({
    description: input.description,
    files: input.files,
    html: input.capture.html ?? null,
    id: input.id,
    name: input.name,
    pageUrl: input.capture.url,
    references: input.references,
    selector: input.capture.selector ?? null,
    userId: owner.id,
  });

  if (!row) {
    throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "The bookmark was not saved" });
  }

  return view(row);
};

/** The account's bookmarks, newest first. */
export const listBookmarks = async (owner: Owner) => {
  const rows = await listOwnBookmarks(owner.id);

  return rows.map((row) => view(row));
};

export const getBookmark = async (owner: Owner, id: string) => {
  const row = await findOwnBookmark(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  return view(row);
};

/** Deletes a bookmark's row, then its files. */
export const removeBookmark = async (owner: Owner, id: string) => {
  if (!(await deleteOwnBookmark(owner.id, id))) {
    throw notFound(id);
  }

  await deletePrefix(bookmarkKey(owner.id, id));

  return { id };
};
