import { z } from "zod";

import { capturedPostSchema } from "./captured-post.ts";
import { elementSpecSchema } from "./element-spec.ts";

export const MAX_REFERENCE_LINKS = 5;
export const REFERENCE_HTML_MAX = 8000;
export const REFERENCE_SELECTOR_MAX = 500;
export const REFERENCE_MAX_FILES = 3;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const REFERENCE_MAX_FILE_BYTES = 4 * 1024 * 1024;

export const REFERENCE_STATUSES = ["saved", "enriching", "ready", "failed"] as const;

/**
 * Where a saved reference is after its save, as a state machine: `saved` (the row is in), `enriching`
 * (its media is being fetched and its blank fields filled), then `ready`, or `failed` when that step
 * broke. A save with nothing to fill starts `ready`. Builds are tracked apart from this.
 */
export type ReferenceStatus = (typeof REFERENCE_STATUSES)[number];

const REFERENCE_MOVES = {
  enriching: ["ready", "failed"],
  failed: [],
  ready: [],
  saved: ["enriching", "failed"],
} satisfies Record<ReferenceStatus, ReferenceStatus[]>;

/** Whether a reference may move from one status to another. */
export const canMoveReference = (from: ReferenceStatus, to: ReferenceStatus) =>
  REFERENCE_MOVES[from].some((next) => next === to);

/** The statuses a reference is still on its way to `ready` in. */
export const SETTLING_STATUSES = [
  "saved",
  "enriching",
] as const satisfies readonly ReferenceStatus[];

/** Whether a reference is still on its way to `ready`: saved, or enriching. */
export const isSettling = (status: ReferenceStatus) =>
  SETTLING_STATUSES.some((settling) => settling === status);

/** Most references one account keeps. */
export const REFERENCE_MAX_COUNT = 500;

/** References the UICapsule agent builds for one account in a calendar month. */
export const AGENT_BUILDS_PER_MONTH = 3;

/** The most tags one reference holds. */
export const REFERENCE_MAX_TAGS = 10;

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

/**
 * Where a reference was taken: the page, the element when one was picked, and what the page itself
 * says (`post`: a site's post, or any page's tags), read off the live page by the extension.
 */
export const referenceSourceSchema = z.object({
  html: z.string().max(REFERENCE_HTML_MAX).optional(),
  post: capturedPostSchema.optional(),
  selector: z.string().trim().max(REFERENCE_SELECTOR_MAX).optional(),
  spec: elementSpecSchema.optional(),
  url: z.url(),
});

/** One tag as stored: lowercase words joined by dashes, so "Onboarding Flow" and "onboarding-flow" are one tag. */
export const normalizeTag = (tag: string) =>
  tag
    .trim()
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, "-")
    .replaceAll(/^-+|-+$/gu, "");

const tagSchema = z
  .string()
  .transform(normalizeTag)
  .pipe(z.string().min(1, "Tags need a letter or digit").max(32, "Keep tags under 32 characters"));

/** A reference's tags, normalized and de-duplicated. */
export const referenceTagsSchema = z
  .array(tagSchema)
  .transform((tags) => [...new Set(tags)])
  .pipe(z.array(z.string()).max(REFERENCE_MAX_TAGS, `At most ${REFERENCE_MAX_TAGS} tags`));

/** Splits what someone typed into a tags field, commas or new lines between tags. */
export const splitTags = (value: string) =>
  value
    .split(/[,\n]/u)
    .map((tag) => tag.trim())
    .filter(Boolean);

/** What sets a reference's public id apart from a component's slug, which can never contain `_`. */
export const REFERENCE_ID_PREFIX = "ref_";

/** A reference's public id, as its URL `/ui/<id>`, `search_ui` and `get_ui_details` name it: `ref_` and its id. */
export const referenceSlug = (id: string) => `${REFERENCE_ID_PREFIX}${id}`;

/** A reference's id as it is stored: 16 lowercase hex characters, no `ref_` prefix. */
export const bareReferenceIdSchema = z
  .string()
  .regex(/^[a-f0-9]{16}$/u, { error: "16 lowercase hex characters" });

/**
 * A reference's id: 16 random hex characters the server hands out when a save starts. Taken with or
 * without its `ref_` prefix, and always stored and returned without it.
 */
export const referenceIdSchema = z
  .string()
  .regex(/^(?:ref_)?[a-f0-9]{16}$/u, { error: '16 lowercase hex characters, after "ref_"' })
  .transform((id) => id.slice(-16));

const fileNameSchema = z
  .string()
  .regex(/^[\w-][\w.-]{0,119}$/u, { error: "Letters, digits, dots, dashes or underscores" })
  .refine((name) => referenceContentType(name) !== undefined, { error: "File type not allowed" });

const fileListSchema = <T extends z.ZodType>(item: T, key: (value: z.infer<T>) => string) =>
  z
    .array(item)
    .max(REFERENCE_MAX_FILES)
    .refine((files) => new Set(files.map(key)).size === files.length, {
      error: "Duplicate file names",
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
    error: "Credit link must be a full URL",
    path: ["url"],
  })
  .refine((credit) => !credit.url || credit.name, {
    error: "Add a name to go with the link",
    path: ["name"],
  });

const authorSchema = z
  .object({ name: z.string().trim().max(80), url: z.string().trim().max(500) })
  .refine((author) => !author.url || z.url().safeParse(author.url).success, {
    error: "Author link must be a full URL",
    path: ["url"],
  });

const optionalAuthorSchema = authorSchema
  .optional()
  .transform((author) => (author && (author.name || author.url) ? author : undefined));

/**
 * What someone writes about a reference, and where it came from when it came from a page. `credit`
 * is the visitor filing a request (signed out only); `author` is who made the original. A name, note
 * or tags left empty are filled in on save from what the reference shows.
 */
export const referenceFieldsSchema = z.object({
  author: optionalAuthorSchema,
  credit: creditSchema.optional(),
  description: z.string().trim().max(2000),
  name: z.string().trim().max(80).default(""),
  links: z
    .array(z.url("Each link must be a full URL"))
    .max(MAX_REFERENCE_LINKS, `At most ${MAX_REFERENCE_LINKS} links`),
  source: referenceSourceSchema.optional(),
  tags: referenceTagsSchema.default([]),
});

export type ReferenceFields = z.infer<typeof referenceFieldsSchema>;

export const createReferenceSchema = referenceFieldsSchema
  .extend({
    files: fileListSchema(fileNameSchema, (name) => name),
    id: referenceIdSchema,
    website: z.string().max(200).optional(),
  })
  .refine((reference) => reference.files.length > 0 || reference.links.length > 0, {
    error: "Attach a screenshot or a recording, or link to where you saw it",
    path: ["files"],
  });

export type CreateReferenceInput = z.infer<typeof createReferenceSchema>;

/** What a client sends to save a reference, before defaults fill in. */
export type CreateReferenceRequest = z.input<typeof createReferenceSchema>;

export const referenceRefSchema = z.object({ id: referenceIdSchema });

/** What the owner can change on a saved reference; a field left out stays as it is. */
export const updateReferenceSchema = z.object({
  author: authorSchema.nullable().optional(),
  description: z.string().trim().max(2000).optional(),
  id: referenceIdSchema,
  name: z.string().trim().min(1, "Give it a name").max(80).optional(),
  tags: referenceTagsSchema.optional(),
});

export type UpdateReferenceInput = z.infer<typeof updateReferenceSchema>;

/**
 * A link to keep in the signed-in account, as the share target and the extension's capture of a
 * post send it. With no name the server names it from the page. `post` is what the extension read
 * off the page about the post at `url`, kept like a capture's `source.post`; `author` is who made
 * it, as the user left it. `tags` are the tags it goes under, added to the reference when the
 * account already keeps one for the page.
 */
export const saveLinkSchema = z.object({
  author: optionalAuthorSchema,
  description: z.string().trim().max(2000).default(""),
  name: z.string().trim().max(80).optional(),
  post: capturedPostSchema.optional(),
  tags: referenceTagsSchema.default([]),
  url: z.url(),
});

/** A link to keep as a client sends it, before defaults fill in. */
export type SaveLinkInput = z.input<typeof saveLinkSchema>;

/** A link to read a page's title, author and media from, before saving it. */
export const previewLinkSchema = z.object({ url: z.url() });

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
