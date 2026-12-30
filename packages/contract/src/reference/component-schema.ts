import { z } from "zod";

import { referenceIdSchema } from "./reference-schema.ts";
import { discoverySlugs } from "./shared-tags.ts";
import { visibilitySchema } from "../visibility.ts";

/** A username as it appears in `/u/<handle>/<slug>`: lowercase letters, digits and inner dashes. */
export const handleSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,37}[a-z0-9])$/u, {
  error: "3 to 39 lowercase letters, digits or dashes, not starting or ending with a dash",
});

/** A component's slug, unique per user. */
export const componentSlugSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/u, {
  error: "Up to 64 lowercase letters, digits or dashes, not starting or ending with a dash",
});

/** A bundle's id: 16 random hex characters the server hands out when a publish starts. */
export const bundleIdSchema = z.string().regex(/^[a-f0-9]{16}$/u, {
  error: "16 lowercase hex characters",
});

const BUNDLE_MAX_FILES = 100;

/** Under Vercel's 4.5MB function body limit, since every file is uploaded through the site. */
export const BUNDLE_MAX_FILE_BYTES = 4 * 1024 * 1024;
const BUNDLE_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Every bundle ships these: the script and stylesheet the preview shell loads by name, and the
 * source's preview, laid out like a `references/<slug>` package so it can be read and installed like
 * a curated one.
 */
export const BUNDLE_REQUIRED_FILES = ["index.js", "index.css", "source/preview.tsx"] as const;

/** Where a bundle's source sits: the same files a `references/<slug>` package holds. */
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

/** The content type a bundle file is uploaded as, or undefined when its extension is not allowed. */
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
  bundle: bundleIdSchema,
  files: z
    .array(bundleFileSchema)
    .min(BUNDLE_REQUIRED_FILES.length)
    .max(BUNDLE_MAX_FILES)
    .refine((files) => new Set(files.map((file) => file.path)).size === files.length, {
      error: "Duplicate file paths",
    })
    .refine((files) => BUNDLE_REQUIRED_FILES.every((name) => files.some((f) => f.path === name)), {
      error: `A bundle must include ${BUNDLE_REQUIRED_FILES.join(", ")}`,
    })
    .refine((files) => files.reduce((total, file) => total + file.size, 0) <= BUNDLE_MAX_BYTES, {
      error: "Bundle is too large",
    }),
  slug: componentSlugSchema,
});

export type CreateUploadInput = z.infer<typeof createUploadSchema>;

const MAX_COMPONENT_TAGS = 5;

const MAX_COMPONENT_CAPTURES = 10;

export const publishSchema = z.object({
  bundle: bundleIdSchema,
  referenceIds: z
    .array(referenceIdSchema)
    .max(MAX_COMPONENT_CAPTURES)
    .default([])
    .describe(
      "Every reference of the account this component was built from, when it was built from any",
    ),
  description: z.string().trim().max(500).default(""),
  name: z.string().trim().min(1).max(120),
  slug: componentSlugSchema,
  tags: z
    .array(z.string().regex(/^[a-z0-9-]{1,32}$/u))
    .max(MAX_COMPONENT_TAGS)
    .default([])
    .describe(
      `Up to ${MAX_COMPONENT_TAGS} tags people filter by. Use this shared list wherever one fits: ${discoverySlugs.join(", ")}`,
    ),
});

export type PublishInput = z.infer<typeof publishSchema>;

export const componentRefSchema = z.object({ slug: componentSlugSchema });

export const setVisibilitySchema = z.object({
  slug: componentSlugSchema,
  visibility: visibilitySchema,
});

/** A fresh bundle id. */
export const newBundleId = () => crypto.getRandomValues(new Uint8Array(8)).toHex();

/** Blob key prefix of every component one user published. */
export const componentUserKey = (userId: string) => `components/${userId}`;

/** Blob key prefix of one component. Keyed by user id, so a renamed handle never moves files. */
export const componentSlugKey = (userId: string, slug: string) =>
  `${componentUserKey(userId)}/${slug}`;

/** Blob key prefix of one bundle. A bundle is immutable once uploaded; a new publish is a new bundle. */
export const bundleKey = (userId: string, slug: string, bundle: string) =>
  `${componentSlugKey(userId, slug)}/${bundle}`;

/** Blob key of one bundle file. */
export const bundleFileKey = (userId: string, slug: string, bundle: string, file: string) =>
  `${bundleKey(userId, slug, bundle)}/${file}`;

/** Path of an account's profile, where its public components live and its owner keeps references. */
export const profilePath = (handle: string) => `/u/${handle}`;

/** Path of a published component's page. */
export const componentPath = (handle: string, slug: string) => `/u/${handle}/${slug}`;

/** Path of a published component's sandboxed preview frame. */
export const componentFramePath = (handle: string, slug: string) =>
  `/preview-frame/u/${encodeURIComponent(handle)}/${encodeURIComponent(slug)}`;
