import { z } from "zod";

/** A username as it appears in `/u/<handle>/<slug>`: lowercase letters, digits and inner dashes. */
export const handleSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,37}[a-z0-9])$/u, {
  message: "3 to 39 lowercase letters, digits or dashes, not starting or ending with a dash",
});

/** A component's slug, unique per user. */
export const componentSlugSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/u, {
  message: "Up to 64 lowercase letters, digits or dashes, not starting or ending with a dash",
});

/** A build's id: 16 random hex characters the server hands out when a publish starts. */
export const componentBuildSchema = z.string().regex(/^[a-f0-9]{16}$/u, {
  message: "16 lowercase hex characters",
});

export const COMPONENT_MAX_FILES = 100;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const COMPONENT_MAX_FILE_BYTES = 4 * 1024 * 1024;
export const COMPONENT_MAX_BUILD_BYTES = 25 * 1024 * 1024;

/**
 * Every build ships these: the bundle and stylesheet the preview shell loads by name, and the
 * source's preview, laid out like a `content/<slug>` package so a featured component can be read
 * and installed like a curated one.
 */
export const COMPONENT_REQUIRED_FILES = ["index.js", "index.css", "source/preview.tsx"] as const;

/** Where a build's source sits: the same files a `content/<slug>` package holds. */
export const COMPONENT_SOURCE_DIR = "source";

/** An optional silent loop of the component, shown as its gallery cover once featured. */
export const COMPONENT_COVER_FILE = "cover.mp4";

const SOURCE_EXTENSIONS = new Set([".json", ".md", ".ts", ".tsx"]);

/**
 * Bare imports a published bundle leaves external. The preview frame maps each to the site's own
 * copy with an import map, so every component shares one React and needs no bundled runtime.
 */
export const COMPONENT_SHARED_MODULES = [
  "react",
  "react/jsx-runtime",
  "react-dom",
  "react-dom/client",
  "motion",
  "motion/react",
] as const;

/** Content type each uploadable extension is pinned to, so a build can only hold what a preview loads. */
export const COMPONENT_CONTENT_TYPES = new Map([
  [".avif", "image/avif"],
  [".css", "text/css"],
  [".gif", "image/gif"],
  [".glb", "model/gltf-binary"],
  [".gltf", "model/gltf+json"],
  [".hdr", "image/vnd.radiance"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript"],
  [".json", "application/json"],
  [".md", "text/markdown; charset=utf-8"],
  [".mp3", "audio/mpeg"],
  [".mp4", "video/mp4"],
  [".otf", "font/otf"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".ts", "text/plain; charset=utf-8"],
  [".tsx", "text/plain; charset=utf-8"],
  [".ttf", "font/ttf"],
  [".wav", "audio/wav"],
  [".webm", "video/webm"],
  [".webp", "image/webp"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

const extensionOf = (file: string) => file.slice(file.lastIndexOf("."));

/** The content type a build file is uploaded as, or undefined when its extension is not allowed. */
export const componentContentType = (file: string) =>
  COMPONENT_CONTENT_TYPES.get(extensionOf(file));

const componentFileSchema = z.object({
  path: z
    .string()
    .max(200)
    .regex(/^(?:[\w-][\w.-]{0,119}\/){0,4}[\w-][\w.-]{0,119}$/u, {
      message: "A relative path of up to 5 segments, each starting with a letter, digit, _ or -",
    })
    .refine((file) => componentContentType(file) !== undefined, {
      message: "File type not allowed",
    })
    .refine(
      (file) =>
        !SOURCE_EXTENSIONS.has(extensionOf(file)) || file.startsWith(`${COMPONENT_SOURCE_DIR}/`),
      { message: `Source files belong under ${COMPONENT_SOURCE_DIR}/` },
    ),
  size: z.int().min(0).max(COMPONENT_MAX_FILE_BYTES),
});

export const createUploadSchema = z.object({
  build: componentBuildSchema,
  files: z
    .array(componentFileSchema)
    .min(COMPONENT_REQUIRED_FILES.length)
    .max(COMPONENT_MAX_FILES)
    .refine((files) => new Set(files.map((file) => file.path)).size === files.length, {
      message: "Duplicate file paths",
    })
    .refine(
      (files) => COMPONENT_REQUIRED_FILES.every((name) => files.some((f) => f.path === name)),
      {
        message: `A build must include ${COMPONENT_REQUIRED_FILES.join(", ")}`,
      },
    )
    .refine(
      (files) => files.reduce((total, file) => total + file.size, 0) <= COMPONENT_MAX_BUILD_BYTES,
      {
        message: "Build is too large",
      },
    ),
  slug: componentSlugSchema,
});

export type CreateUploadInput = z.infer<typeof createUploadSchema>;

export const MAX_COMPONENT_TAGS = 5;

export const publishSchema = z.object({
  build: componentBuildSchema,
  captureId: z
    .string()
    .regex(/^[a-f0-9]{16}$/u)
    .optional()
    .describe("The capture this component was built from, when it was built from one"),
  description: z.string().trim().max(500).default(""),
  name: z.string().trim().min(1).max(120),
  slug: componentSlugSchema,
  tags: z
    .array(z.string().regex(/^[a-z0-9-]{1,32}$/u))
    .max(MAX_COMPONENT_TAGS)
    .default([]),
});

export type PublishInput = z.infer<typeof publishSchema>;

export const componentRefSchema = z.object({ slug: componentSlugSchema });

export const visibilitySchema = z.enum(["private", "public"]);

export type Visibility = z.infer<typeof visibilitySchema>;

export const setVisibilitySchema = z.object({
  slug: componentSlugSchema,
  visibility: visibilitySchema,
});

export const prepareSchema = z.object({ slug: componentSlugSchema });

/** A fresh build id. */
export const newComponentBuild = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/** Blob key prefix of every component one user published. */
export const componentUserKey = (userId: string) => `components/${userId}`;

/** Blob key prefix of one component. Keyed by user id, so a renamed handle never moves files. */
export const componentSlugKey = (userId: string, slug: string) =>
  `${componentUserKey(userId)}/${slug}`;

/** Blob key prefix of one build. A build is immutable once uploaded; a new publish is a new build. */
export const componentBuildKey = (userId: string, slug: string, build: string) =>
  `${componentSlugKey(userId, slug)}/${build}`;

/** Blob key of one build file. */
export const componentFileKey = (userId: string, slug: string, build: string, file: string) =>
  `${componentBuildKey(userId, slug, build)}/${file}`;

/** Path of a published component's page. */
export const componentPath = (handle: string, slug: string) => `/u/${handle}/${slug}`;

/** Path of a published component's sandboxed preview frame. */
export const componentFramePath = (handle: string, slug: string) =>
  `/preview-frame/u/${encodeURIComponent(handle)}/${encodeURIComponent(slug)}`;
