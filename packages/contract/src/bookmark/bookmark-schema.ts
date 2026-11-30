import { z } from "zod";

import { MAX_REFERENCE_LINKS, captureSchema } from "../request/request-schema";

export const BOOKMARK_MAX_FILES = 3;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const BOOKMARK_MAX_FILE_BYTES = 4 * 1024 * 1024;

/** Most bookmarks one account keeps. */
export const BOOKMARK_MAX_COUNT = 500;

/** Content type each file extension is stored as: the screenshot, and a picked video. */
export const BOOKMARK_CONTENT_TYPES = new Map([
  [".gif", "image/gif"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".mp4", "video/mp4"],
  [".png", "image/png"],
  [".webm", "video/webm"],
  [".webp", "image/webp"],
]);

/** The file extension a content type is stored under, or undefined when it is not allowed. */
export const bookmarkExtension = (contentType: string) =>
  [...BOOKMARK_CONTENT_TYPES].find(([, type]) => type === contentType)?.[0];

/** The content type a bookmark file is stored as, or undefined when its extension is not allowed. */
export const bookmarkContentType = (name: string) =>
  BOOKMARK_CONTENT_TYPES.get(name.slice(name.lastIndexOf(".")));

/** A bookmark's id: 16 random hex characters the server hands out when a save starts. */
export const bookmarkIdSchema = z.string().regex(/^[a-f0-9]{16}$/u, {
  message: "16 lowercase hex characters",
});

const fileNameSchema = z
  .string()
  .regex(/^[\w-][\w.-]{0,119}$/u, { message: "Letters, digits, dots, dashes or underscores" })
  .refine((name) => bookmarkContentType(name) !== undefined, { message: "File type not allowed" });

const fileNamesSchema = <T extends z.ZodType>(item: T, key: (value: z.infer<T>) => string) =>
  z
    .array(item)
    .min(1, "Attach the screenshot")
    .max(BOOKMARK_MAX_FILES)
    .refine((files) => new Set(files.map(key)).size === files.length, {
      message: "Duplicate file names",
    });

export const prepareBookmarkSchema = z.object({
  files: fileNamesSchema(
    z.object({ name: fileNameSchema, size: z.int().min(1).max(BOOKMARK_MAX_FILE_BYTES) }),
    (file) => file.name,
  ),
});

export type PrepareBookmarkInput = z.infer<typeof prepareBookmarkSchema>;

/** What a user writes about a capture, and where it came from. */
export const bookmarkFieldsSchema = z.object({
  capture: captureSchema,
  description: z.string().trim().max(2000),
  name: z.string().trim().min(1, "Give it a name").max(80),
  references: z
    .array(z.url("Each reference must be a full URL"))
    .max(MAX_REFERENCE_LINKS, `At most ${MAX_REFERENCE_LINKS} links`),
});

export type BookmarkFields = z.infer<typeof bookmarkFieldsSchema>;

export const createBookmarkSchema = bookmarkFieldsSchema.extend({
  files: fileNamesSchema(fileNameSchema, (name) => name),
  id: bookmarkIdSchema,
});

export type CreateBookmarkInput = z.infer<typeof createBookmarkSchema>;

export const bookmarkRefSchema = z.object({ id: bookmarkIdSchema });

/** A fresh bookmark id. */
export const newBookmarkId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/** Blob key prefix of every bookmark one user saved. */
export const bookmarkUserKey = (userId: string) => `bookmarks/${userId}`;

/** Blob key prefix of one bookmark's files. */
export const bookmarkKey = (userId: string, id: string) => `${bookmarkUserKey(userId)}/${id}`;

/** Blob key of one bookmark file. */
export const bookmarkFileKey = (userId: string, id: string, name: string) =>
  `${bookmarkKey(userId, id)}/${name}`;
