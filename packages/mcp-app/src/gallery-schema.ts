import { z } from "zod";

/** Versioned: a breaking change to the view or its data ships under a new URI. */
export const GALLERY_RESOURCE_URI = "ui://uicapsule/gallery-v3.html";

const coverSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("image"), url: z.url() }),
  z.object({ poster: z.url(), type: z.literal("video"), url: z.url() }),
]);

const entryFields = {
  cover: coverSchema.optional(),
  description: z.string(),
  id: z.string(),
  name: z.string(),
  tags: z.array(z.string()),
  url: z.url(),
};

const componentEntrySchema = z.looseObject({
  ...entryFields,
  by: z.string().nullable(),
  install: z.string().nullable(),
  kind: z.literal("component"),
  sourceUrl: z.string().nullable(),
  visibility: z.enum(["private", "public"]),
});

const referenceEntrySchema = z.looseObject({
  ...entryFields,
  author: z.string().nullable(),
  build: z.enum(["saved", "building", "built", "failed"]),
  by: z.string().nullable(),
  kind: z.literal("reference"),
  pageUrl: z.string().nullable(),
  visibility: z.enum(["private", "public"]),
});

const galleryEntrySchema = z.discriminatedUnion("kind", [
  componentEntrySchema,
  referenceEntrySchema,
]);

/** `search_ui`'s structured result: what the model reads and the gallery view renders. */
export const galleryResultSchema = z.looseObject({ results: z.array(galleryEntrySchema) });

/** The arguments `search_ui` was called with, as far as the view needs them. */
export const searchArgumentsSchema = z.looseObject({
  kind: z.enum(["component", "reference"]).optional(),
  query: z.string().optional(),
});

export type GalleryCover = z.infer<typeof coverSchema>;

export type GalleryEntry = z.infer<typeof galleryEntrySchema>;

export type ComponentEntry = z.infer<typeof componentEntrySchema>;

export type ReferenceEntry = z.infer<typeof referenceEntrySchema>;

export type SearchArguments = z.infer<typeof searchArgumentsSchema>;

export type GalleryResult = z.infer<typeof galleryResultSchema>;
