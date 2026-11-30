import { z } from "zod";

export const MAX_REFERENCE_LINKS = 5;
export const CAPTURE_HTML_MAX = 8000;
export const CAPTURE_SELECTOR_MAX = 500;
export const CAPTURE_MAX_FILES = 3;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const CAPTURE_MAX_FILE_BYTES = 4 * 1024 * 1024;

/** Most captures one account keeps. */
export const CAPTURE_MAX_COUNT = 500;

/** Captures the UICapsule agent builds for one account in a calendar month. */
export const AGENT_BUILDS_PER_MONTH = 3;

/** Anonymous captures one client may start in an hour. */
export const ANONYMOUS_CAPTURES_PER_HOUR = 5;

const CAPTURE_FILE_TYPES = [
  { contentType: "image/gif", extension: ".gif", kind: "image" },
  { contentType: "image/jpeg", extension: ".jpg", kind: "image" },
  { contentType: "image/jpeg", extension: ".jpeg", kind: "image" },
  { contentType: "image/png", extension: ".png", kind: "image" },
  { contentType: "image/webp", extension: ".webp", kind: "image" },
  { contentType: "video/mp4", extension: ".mp4", kind: "video" },
  { contentType: "video/quicktime", extension: ".mov", kind: "video" },
  { contentType: "video/webm", extension: ".webm", kind: "video" },
] as const;

export type CaptureFileKind = (typeof CAPTURE_FILE_TYPES)[number]["kind"];

/** Whether a content type is an image or a video a capture may hold, or undefined when it may not. */
export const captureFileKind = (contentType: string) =>
  CAPTURE_FILE_TYPES.find((type) => type.contentType === contentType)?.kind;

/** The file extension a content type is stored under, or undefined when it is not allowed. */
export const captureExtension = (contentType: string) =>
  CAPTURE_FILE_TYPES.find((type) => type.contentType === contentType)?.extension;

/** The content type a capture file is stored as, or undefined when its extension is not allowed. */
export const captureContentType = (name: string) => {
  const extension = name.slice(name.lastIndexOf(".")).toLowerCase();

  return CAPTURE_FILE_TYPES.find((type) => type.extension === extension)?.contentType;
};

/** Where a capture was taken: the page, and the element when one was picked. */
export const captureSourceSchema = z.object({
  html: z.string().max(CAPTURE_HTML_MAX).optional(),
  selector: z.string().trim().max(CAPTURE_SELECTOR_MAX).optional(),
  url: z.url(),
});

export type CaptureSource = z.infer<typeof captureSourceSchema>;

/** A capture's id: 16 random hex characters the server hands out when a save starts. */
export const captureIdSchema = z.string().regex(/^[a-f0-9]{16}$/u, {
  message: "16 lowercase hex characters",
});

const fileNameSchema = z
  .string()
  .regex(/^[\w-][\w.-]{0,119}$/u, { message: "Letters, digits, dots, dashes or underscores" })
  .refine((name) => captureContentType(name) !== undefined, { message: "File type not allowed" });

const fileListSchema = <T extends z.ZodType>(item: T, key: (value: z.infer<T>) => string) =>
  z
    .array(item)
    .max(CAPTURE_MAX_FILES)
    .refine((files) => new Set(files.map(key)).size === files.length, {
      message: "Duplicate file names",
    });

export const prepareCaptureSchema = z.object({
  files: fileListSchema(
    z.object({ name: fileNameSchema, size: z.int().min(1).max(CAPTURE_MAX_FILE_BYTES) }),
    (file) => file.name,
  ),
});

export type PrepareCaptureInput = z.infer<typeof prepareCaptureSchema>;

/** Who to credit when a public capture becomes a gallery component. */
export const creditSchema = z
  .object({ name: z.string().trim().max(80), url: z.string().trim().max(200) })
  .refine((credit) => !credit.url || z.url().safeParse(credit.url).success, {
    message: "Credit link must be a full URL",
    path: ["url"],
  })
  .refine((credit) => !credit.url || credit.name, {
    message: "Add a name to go with the link",
    path: ["name"],
  });

export type Credit = z.infer<typeof creditSchema>;

/** What a visitor writes about a capture, and where it came from when it came from a page. */
export const captureFieldsSchema = z.object({
  credit: creditSchema.optional(),
  description: z.string().trim().max(2000),
  name: z.string().trim().min(1, "Give it a name").max(80),
  references: z
    .array(z.url("Each reference must be a full URL"))
    .max(MAX_REFERENCE_LINKS, `At most ${MAX_REFERENCE_LINKS} links`),
  source: captureSourceSchema.optional(),
});

export type CaptureFields = z.infer<typeof captureFieldsSchema>;

export const createCaptureSchema = captureFieldsSchema
  .extend({
    files: fileListSchema(fileNameSchema, (name) => name),
    id: captureIdSchema,
    website: z.string().max(200).optional(),
  })
  .refine((capture) => capture.files.length > 0 || capture.references.length > 0, {
    message: "Attach a screenshot or a recording, or link to where you saw it",
    path: ["files"],
  });

export type CreateCaptureInput = z.infer<typeof createCaptureSchema>;

export const captureRefSchema = z.object({ id: captureIdSchema });

/** A fresh capture id. */
export const newCaptureId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/** Blob key prefix of every capture one owner saved; anonymous captures share one. */
export const captureOwnerKey = (userId: string | null) => `captures/${userId ?? "anonymous"}`;

/** Blob key prefix of one capture's files. */
export const captureKey = (userId: string | null, id: string) => `${captureOwnerKey(userId)}/${id}`;

/** Blob key of one capture file. */
export const captureFileKey = (userId: string | null, id: string, name: string) =>
  `${captureKey(userId, id)}/${name}`;
