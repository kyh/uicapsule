import { z } from "zod";

import { elementSlugs } from "@repo/contract/reference/shared-tags";
import { upstreamItem } from "./upstream.ts";

const tagsSchema = z
  .array(z.string())
  .refine((tags) => tags.filter((tag) => elementSlugs.has(tag)).length === 1, {
    error: `tags must contain exactly one element tag: ${[...elementSlugs].join(", ")}`,
  });

const linkSchema = z.object({ label: z.string().min(1), url: z.url() });

const coverKeySchema = z
  .string()
  .regex(/^components\/[a-z0-9-]+\/[\w.-]+\.(?:mp4|webm|png|jpe?g|webp|gif)$/u, {
    error: "cover must be a bucket key like components/<slug>/<slug>.mp4",
  });

const homeKeySchema = z.string().regex(/^og\/[\w.-]+\.(?:mp4|jpg)$/u, {
  error: "a home page media key like og/og.mp4",
});

// WARNING: the site frames these hosts, so adding one is a reviewed edit here, never a meta.json field.
const REMOTE_FRAME_HOSTS: ReadonlySet<string> = new Set(["covid-19.kyh.io"]);

const iframeUrlSchema = z
  .url({ protocol: /^https$/u })
  .refine((url) => REMOTE_FRAME_HOSTS.has(new URL(url).hostname), {
    error: `iframeUrl host must be one of: ${[...REMOTE_FRAME_HOSTS].join(", ")}`,
  });

const linkedPersonSchema = z.object({
  avatarUrl: z.url().optional(),
  name: z.string().min(1),
  url: z.url(),
});

const metadataFields = {
  addedAt: z.iso.date(),
  authors: z.array(linkedPersonSchema).optional(),
  category: z.enum(["marketing", "application", "mobile"]).optional(),
  cover: coverKeySchema.optional(),
  defaultSize: z.enum(["full", "md", "sm"]).optional(),
  description: z.string().min(1),
  featured: z.boolean().optional(),
  inspiredBy: z.array(linkSchema).optional(),
  name: z.string(),
  requestedBy: linkedPersonSchema.optional(),
  tags: tagsSchema,
};

const registryAddress = z.union(
  [
    z.string().regex(/^[\w.-]+\/[\w.-]+$/u),
    z.string().regex(/^@[\w-]+$/u),
    z.url({ protocol: /^https$/u }).refine((url) => url.includes("{name}")),
  ],
  { error: "a shadcn registry: a GitHub owner/repo, an @namespace, or an https URL with {name}" },
);

const upstreamSchema = z
  .object({
    item: z.string(),
    registries: z.record(
      z.string().regex(/^[a-z0-9-]+$/u, { error: "lowercase letters, digits and dashes" }),
      registryAddress,
    ),
    url: z.url(),
  })
  .refine(({ item, registries }) => upstreamItem(registries, item) !== null, {
    error: "item must be <registry>/<item>, from one of the registries",
  });

/** The author's own shadcn registries, which a component we only showcase is installed from. */
export type Upstream = z.infer<typeof upstreamSchema>;

const builtOnSchema = z.object({
  repository: z.string().regex(/^[\w.-]+\/[\w-][\w.-]*$/u, { error: "a GitHub owner/repo" }),
  roots: z.array(z.string().regex(/^src(?:\/[\w-]+)*$/u, { error: "a folder under src/" })).min(1),
});

/**
 * The repository a component's source starts from. Its code comes from our backup into a folder named after
 * the repository, never committed. `roots` are the folders it is looked up in, the first match winning.
 */
export type BuiltOn = z.infer<typeof builtOnSchema>;

/**
 * A gallery component's slug, its folder under `references/`: lowercase words joined by dashes. It never
 * holds `_`, so it can't be mistaken for a reference's `ref_` id, which shares `/ui/<slug>`.
 */
export const gallerySlugSchema = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u, {
  error: "lowercase letters and digits in words joined by dashes",
});

export const componentMetaSchema = z.discriminatedUnion("type", [
  z.object({
    ...metadataFields,
    builtOn: builtOnSchema.optional(),
    type: z.literal("local").default("local"),
    upstream: upstreamSchema.optional(),
  }),
  z.object({
    ...metadataFields,
    iframeUrl: iframeUrlSchema,
    sourceUrl: z.string().min(1),
    type: z.literal("remote"),
  }),
]);

export type ComponentSummary = z.infer<typeof componentMetaSchema> & { slug: string };

export type LocalComponentSummary = Extract<ComponentSummary, { type: "local" }>;

export type DefaultSize = NonNullable<ComponentSummary["defaultSize"]>;

export const coverMediaSchema = z.object({
  cover: coverKeySchema,
  duration: z.number().positive(),
  height: z.int().positive(),
  uploadDate: z.iso.date(),
  width: z.int().positive(),
});

export type CoverMedia = z.infer<typeof coverMediaSchema>;

/** Bucket key of a cover's share still: the cover's own key, as a jpg. */
export const coverStillKey = (cover: string) => cover.replace(/\.[^.]+$/u, ".jpg");

/** Bucket keys of the home page's share video and its poster, written by `pnpm og:video`. */
export const homeMediaSchema = z.object({
  poster: homeKeySchema,
  video: homeKeySchema,
});

export type HomeMedia = z.infer<typeof homeMediaSchema>;

export interface SourceFile {
  path: string;
  code: string;
}

export const componentPackageSchema = z.object({
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
  peerDependencies: z.record(z.string(), z.string()).optional(),
});
