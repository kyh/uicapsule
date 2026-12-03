import { z } from "zod";

export const MAX_REFERENCE_LINKS = 5;
export const IDEA_HTML_MAX = 8000;
export const IDEA_SELECTOR_MAX = 500;
export const IDEA_MAX_FILES = 3;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const IDEA_MAX_FILE_BYTES = 4 * 1024 * 1024;

/** Most ideas one account keeps. */
export const IDEA_MAX_COUNT = 500;

/** Ideas the UICapsule agent builds for one account in a calendar month. */
export const AGENT_BUILDS_PER_MONTH = 3;

/** Anonymous ideas one client may start in an hour. */
export const ANONYMOUS_IDEAS_PER_HOUR = 5;

const IDEA_FILE_TYPES = [
  { contentType: "image/gif", extension: ".gif", kind: "image" },
  { contentType: "image/jpeg", extension: ".jpg", kind: "image" },
  { contentType: "image/jpeg", extension: ".jpeg", kind: "image" },
  { contentType: "image/png", extension: ".png", kind: "image" },
  { contentType: "image/webp", extension: ".webp", kind: "image" },
  { contentType: "video/mp4", extension: ".mp4", kind: "video" },
  { contentType: "video/quicktime", extension: ".mov", kind: "video" },
  { contentType: "video/webm", extension: ".webm", kind: "video" },
] as const;

export type IdeaFileKind = (typeof IDEA_FILE_TYPES)[number]["kind"];

/** Whether a content type is an image or a video an idea may hold, or undefined when it may not. */
export const ideaFileKind = (contentType: string) =>
  IDEA_FILE_TYPES.find((type) => type.contentType === contentType)?.kind;

/** The file extension a content type is stored under, or undefined when it is not allowed. */
export const ideaExtension = (contentType: string) =>
  IDEA_FILE_TYPES.find((type) => type.contentType === contentType)?.extension;

/** The content type an idea file is stored as, or undefined when its extension is not allowed. */
export const ideaContentType = (name: string) => {
  const extension = name.slice(name.lastIndexOf(".")).toLowerCase();

  return IDEA_FILE_TYPES.find((type) => type.extension === extension)?.contentType;
};

/** Where an idea was taken: the page, and the element when one was picked. */
export const ideaSourceSchema = z.object({
  html: z.string().max(IDEA_HTML_MAX).optional(),
  selector: z.string().trim().max(IDEA_SELECTOR_MAX).optional(),
  url: z.url(),
});

/** An idea's id: 16 random hex characters the server hands out when a save starts. */
export const ideaIdSchema = z.string().regex(/^[a-f0-9]{16}$/u, {
  message: "16 lowercase hex characters",
});

const fileNameSchema = z
  .string()
  .regex(/^[\w-][\w.-]{0,119}$/u, { message: "Letters, digits, dots, dashes or underscores" })
  .refine((name) => ideaContentType(name) !== undefined, { message: "File type not allowed" });

const fileListSchema = <T extends z.ZodType>(item: T, key: (value: z.infer<T>) => string) =>
  z
    .array(item)
    .max(IDEA_MAX_FILES)
    .refine((files) => new Set(files.map(key)).size === files.length, {
      message: "Duplicate file names",
    });

export const prepareIdeaSchema = z.object({
  files: fileListSchema(
    z.object({ name: fileNameSchema, size: z.int().min(1).max(IDEA_MAX_FILE_BYTES) }),
    (file) => file.name,
  ),
});

export type PrepareIdeaInput = z.infer<typeof prepareIdeaSchema>;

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

/** What a visitor writes about an idea, and where it came from when it came from a page. */
export const ideaFieldsSchema = z.object({
  credit: creditSchema.optional(),
  description: z.string().trim().max(2000),
  name: z.string().trim().min(1, "Give it a name").max(80),
  references: z
    .array(z.url("Each reference must be a full URL"))
    .max(MAX_REFERENCE_LINKS, `At most ${MAX_REFERENCE_LINKS} links`),
  source: ideaSourceSchema.optional(),
});

export type IdeaFields = z.infer<typeof ideaFieldsSchema>;

export const createIdeaSchema = ideaFieldsSchema
  .extend({
    files: fileListSchema(fileNameSchema, (name) => name),
    id: ideaIdSchema,
    website: z.string().max(200).optional(),
  })
  .refine((idea) => idea.files.length > 0 || idea.references.length > 0, {
    message: "Attach a screenshot or a recording, or link to where you saw it",
    path: ["files"],
  });

export type CreateIdeaInput = z.infer<typeof createIdeaSchema>;

export const ideaRefSchema = z.object({ id: ideaIdSchema });

/** A fresh idea id. */
export const newIdeaId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/** Blob key prefix of every idea one owner saved; a visitor's files wait under one until filed. */
export const ideaOwnerKey = (userId: string | null) => `ideas/${userId ?? "anonymous"}`;

/** Blob key prefix of one idea's files. */
export const ideaKey = (userId: string | null, id: string) => `${ideaOwnerKey(userId)}/${id}`;

/** Blob key of one idea file. */
export const ideaFileKey = (userId: string | null, id: string, name: string) =>
  `${ideaKey(userId, id)}/${name}`;
