import { z } from "zod";

export const MAX_REFERENCE_LINKS = 5;
export const REFERENCE_HTML_MAX = 8000;
export const REFERENCE_SELECTOR_MAX = 500;
export const REFERENCE_MAX_FILES = 3;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const REFERENCE_MAX_FILE_BYTES = 4 * 1024 * 1024;

/** Most references one account keeps. */
export const REFERENCE_MAX_COUNT = 500;

/** References the UICapsule agent builds for one account in a calendar month. */
export const AGENT_BUILDS_PER_MONTH = 3;

/** Anonymous references one client may start in an hour. */
export const ANONYMOUS_REFERENCES_PER_HOUR = 5;

const REFERENCE_FILE_TYPES = [
  { contentType: "image/gif", extension: ".gif", kind: "image" },
  { contentType: "image/jpeg", extension: ".jpg", kind: "image" },
  { contentType: "image/jpeg", extension: ".jpeg", kind: "image" },
  { contentType: "image/png", extension: ".png", kind: "image" },
  { contentType: "image/webp", extension: ".webp", kind: "image" },
  { contentType: "video/mp4", extension: ".mp4", kind: "video" },
  { contentType: "video/quicktime", extension: ".mov", kind: "video" },
  { contentType: "video/webm", extension: ".webm", kind: "video" },
] as const;

export type ReferenceFileKind = (typeof REFERENCE_FILE_TYPES)[number]["kind"];

/** Whether a content type is an image or a video a reference may hold, or undefined when it may not. */
export const referenceFileKind = (contentType: string) =>
  REFERENCE_FILE_TYPES.find((type) => type.contentType === contentType)?.kind;

/** The file extension a content type is stored under, or undefined when it is not allowed. */
export const referenceExtension = (contentType: string) =>
  REFERENCE_FILE_TYPES.find((type) => type.contentType === contentType)?.extension;

/** The content type a reference file is stored as, or undefined when its extension is not allowed. */
export const referenceContentType = (name: string) => {
  const extension = name.slice(name.lastIndexOf(".")).toLowerCase();

  return REFERENCE_FILE_TYPES.find((type) => type.extension === extension)?.contentType;
};

/** Where a reference was taken: the page, and the element when one was picked. */
export const referenceSourceSchema = z.object({
  html: z.string().max(REFERENCE_HTML_MAX).optional(),
  selector: z.string().trim().max(REFERENCE_SELECTOR_MAX).optional(),
  url: z.url(),
});

/** A reference's id: 16 random hex characters the server hands out when a save starts. */
export const referenceIdSchema = z.string().regex(/^[a-f0-9]{16}$/u, {
  message: "16 lowercase hex characters",
});

const fileNameSchema = z
  .string()
  .regex(/^[\w-][\w.-]{0,119}$/u, { message: "Letters, digits, dots, dashes or underscores" })
  .refine((name) => referenceContentType(name) !== undefined, { message: "File type not allowed" });

const fileListSchema = <T extends z.ZodType>(item: T, key: (value: z.infer<T>) => string) =>
  z
    .array(item)
    .max(REFERENCE_MAX_FILES)
    .refine((files) => new Set(files.map(key)).size === files.length, {
      message: "Duplicate file names",
    });

export const prepareReferenceSchema = z.object({
  files: fileListSchema(
    z.object({ name: fileNameSchema, size: z.int().min(1).max(REFERENCE_MAX_FILE_BYTES) }),
    (file) => file.name,
  ),
});

export type PrepareReferenceInput = z.infer<typeof prepareReferenceSchema>;

const creditSchema = z
  .object({ name: z.string().trim().max(80), url: z.string().trim().max(200) })
  .refine((credit) => !credit.url || z.url().safeParse(credit.url).success, {
    message: "Credit link must be a full URL",
    path: ["url"],
  })
  .refine((credit) => !credit.url || credit.name, {
    message: "Add a name to go with the link",
    path: ["name"],
  });

/** What a visitor writes about a reference, and where it came from when it came from a page. */
export const referenceFieldsSchema = z.object({
  credit: creditSchema.optional(),
  description: z.string().trim().max(2000),
  name: z.string().trim().min(1, "Give it a name").max(80),
  links: z
    .array(z.url("Each link must be a full URL"))
    .max(MAX_REFERENCE_LINKS, `At most ${MAX_REFERENCE_LINKS} links`),
  source: referenceSourceSchema.optional(),
});

export type ReferenceFields = z.infer<typeof referenceFieldsSchema>;

export const createReferenceSchema = referenceFieldsSchema
  .extend({
    files: fileListSchema(fileNameSchema, (name) => name),
    id: referenceIdSchema,
    website: z.string().max(200).optional(),
  })
  .refine((reference) => reference.files.length > 0 || reference.links.length > 0, {
    message: "Attach a screenshot or a recording, or link to where you saw it",
    path: ["files"],
  });

export type CreateReferenceInput = z.infer<typeof createReferenceSchema>;

export const referenceRefSchema = z.object({ id: referenceIdSchema });

/** A fresh reference id. */
export const newReferenceId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/** Blob key prefix of every reference one owner saved; a visitor's files wait under one until filed. */
export const referenceOwnerKey = (userId: string | null) => `references/${userId ?? "anonymous"}`;

/** Blob key prefix of one reference's files. */
export const referenceKey = (userId: string | null, id: string) =>
  `${referenceOwnerKey(userId)}/${id}`;

/** Blob key of one reference file. */
export const referenceFileKey = (userId: string | null, id: string, name: string) =>
  `${referenceKey(userId, id)}/${name}`;
