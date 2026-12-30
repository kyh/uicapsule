import { z } from "zod";

import { referenceIdSchema } from "../reference/reference-schema.ts";
import { visibilitySchema } from "../visibility.ts";

/** A username as it appears in `/u/<handle>/<slug>`: lowercase letters, digits and inner dashes. */
export const handleSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,37}[a-z0-9])$/u, {
  error: "3 to 39 lowercase letters, digits or dashes, not starting or ending with a dash",
});

/** A component's slug, unique per user. */
export const buildSlugSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/u, {
  error: "Up to 64 lowercase letters, digits or dashes, not starting or ending with a dash",
});

/** A build's id: 16 random hex characters the server hands out when a publish starts. */
export const bundleIdSchema = z.string().regex(/^[a-f0-9]{16}$/u, {
  error: "16 lowercase hex characters",
});

const BUNDLE_MAX_FILES = 100;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const BUNDLE_MAX_FILE_BYTES = 4 * 1024 * 1024;
const BUNDLE_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Every build ships these: the bundle and stylesheet the preview shell loads by name, and the
 * source's preview, laid out like a `builds/<slug>` package so it can be read and installed like
 * a curated one.
 */
export const BUNDLE_REQUIRED_FILES = ["index.js", "index.css", "source/preview.tsx"] as const;

/** Where a build's source sits: the same files a `builds/<slug>` package holds. */
export const BUNDLE_SOURCE_DIR = "source";

const SOURCE_EXTENSIONS = new Set([".json", ".md", ".ts", ".tsx"]);

/**
 * Bare imports a published bundle leaves external. The preview frame maps each to the site's own
 * copy with an import map, so every component shares one React and needs no bundled runtime.
 */
export const BUNDLE_SHARED_MODULES = [
  "react",
  "react/jsx-runtime",
  "react-dom",
  "react-dom/client",
  "motion",
  "motion/react",
] as const;

const BUNDLE_CONTENT_TYPES = new Map([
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
export const bundleContentType = (file: string) => BUNDLE_CONTENT_TYPES.get(extensionOf(file));

const bundleFileSchema = z.object({
  path: z
    .string()
    .max(200)
    .regex(/^(?:[\w-][\w.-]{0,119}\/){0,4}[\w-][\w.-]{0,119}$/u, {
      error: "A relative path of up to 5 segments, each starting with a letter, digit, _ or -",
    })
    .refine((file) => bundleContentType(file) !== undefined, {
      error: "File type not allowed",
    })
    .refine(
      (file) =>
        !SOURCE_EXTENSIONS.has(extensionOf(file)) || file.startsWith(`${BUNDLE_SOURCE_DIR}/`),
      { error: `Source files belong under ${BUNDLE_SOURCE_DIR}/` },
    ),
  size: z.int().min(0).max(BUNDLE_MAX_FILE_BYTES),
});

export const createUploadSchema = z.object({
  build: bundleIdSchema,
  files: z
    .array(bundleFileSchema)
    .min(BUNDLE_REQUIRED_FILES.length)
    .max(BUNDLE_MAX_FILES)
    .refine((files) => new Set(files.map((file) => file.path)).size === files.length, {
      error: "Duplicate file paths",
    })
    .refine((files) => BUNDLE_REQUIRED_FILES.every((name) => files.some((f) => f.path === name)), {
      error: `A build must include ${BUNDLE_REQUIRED_FILES.join(", ")}`,
    })
    .refine((files) => files.reduce((total, file) => total + file.size, 0) <= BUNDLE_MAX_BYTES, {
      error: "Build is too large",
    }),
  slug: buildSlugSchema,
});

export type CreateUploadInput = z.infer<typeof createUploadSchema>;

const MAX_BUILD_TAGS = 5;

const MAX_BUILD_REFERENCES = 10;

export const publishSchema = z.object({
  build: bundleIdSchema,
  referenceIds: z
    .array(referenceIdSchema)
    .max(MAX_BUILD_REFERENCES)
    .default([])
    .describe(
      "Every reference of the account this component was built from, when it was built from any",
    ),
  description: z.string().trim().max(500).default(""),
  name: z.string().trim().min(1).max(120),
  slug: buildSlugSchema,
  tags: z
    .array(z.string().regex(/^[a-z0-9-]{1,32}$/u))
    .max(MAX_BUILD_TAGS)
    .default([]),
});

export type PublishInput = z.infer<typeof publishSchema>;

export const buildRefSchema = z.object({ slug: buildSlugSchema });

export const setVisibilitySchema = z.object({
  slug: buildSlugSchema,
  visibility: visibilitySchema,
});

/** A fresh build id. */
export const newBundleId = () => crypto.getRandomValues(new Uint8Array(8)).toHex();

/** Blob key prefix of every component one user published. */
export const buildUserKey = (userId: string) => `components/${userId}`;

/** Blob key prefix of one component. Keyed by user id, so a renamed handle never moves files. */
export const buildSlugKey = (userId: string, slug: string) => `${buildUserKey(userId)}/${slug}`;

/** Blob key prefix of one build. A build is immutable once uploaded; a new publish is a new build. */
export const bundleKey = (userId: string, slug: string, build: string) =>
  `${buildSlugKey(userId, slug)}/${build}`;

/** Blob key of one build file. */
export const bundleFileKey = (userId: string, slug: string, build: string, file: string) =>
  `${bundleKey(userId, slug, build)}/${file}`;

/** Path of an account's profile, where its public components live and its owner keeps references. */
export const profilePath = (handle: string) => `/u/${handle}`;

/** Path of a published component's page. */
export const buildPath = (handle: string, slug: string) => `/u/${handle}/${slug}`;

/** Path of a published component's sandboxed preview frame. */
export const buildFramePath = (handle: string, slug: string) =>
  `/preview-frame/u/${encodeURIComponent(handle)}/${encodeURIComponent(slug)}`;
