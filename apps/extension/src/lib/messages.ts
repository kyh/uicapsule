import { capturedPostSchema } from "@repo/contract/reference/captured-post";
import { referenceSourceSchema } from "@repo/contract/reference/reference-schema";
import { z } from "zod";

const rectSchema = z.object({
  height: z.number(),
  width: z.number(),
  x: z.number(),
  y: z.number(),
});

export type Rect = z.infer<typeof rectSchema>;

const viewportSchema = z.object({ height: z.number(), width: z.number() });

const encodedSchema = z.object({
  base64: z.string(),
  name: z.string(),
  type: z.string(),
});

export type Encoded = z.infer<typeof encodedSchema>;

const draftSchema = z.object({
  author: z.object({ name: z.string(), url: z.string() }).optional(),
  credit: z.object({ name: z.string(), url: z.string() }).optional(),
  description: z.string(),
  name: z.string(),
  links: z.array(z.string()),
  source: referenceSourceSchema,
  tags: z.array(z.string()),
});

export type Draft = z.infer<typeof draftSchema>;

/** What the in-page overlay asks of the background worker. */
export const workerRequestSchema = z.discriminatedUnion("type", [
  z.object({ rect: rectSchema, type: z.literal("capture"), viewport: viewportSchema }),
  z.object({ src: z.string(), type: z.literal("video") }),
  z.object({ type: z.literal("tile") }),
  z.object({ draft: draftSchema, files: z.array(encodedSchema), type: z.literal("save") }),
  z.object({ type: z.literal("session") }),
  z.object({ type: z.literal("tags") }),
  z.object({
    post: capturedPostSchema.optional(),
    tag: z.string().nullable(),
    type: z.literal("saveLink"),
    url: z.string(),
  }),
]);

export type WorkerRequest = z.infer<typeof workerRequestSchema>;

export const fileResultSchema = z.discriminatedUnion("ok", [
  z.object({ file: encodedSchema, ok: z.literal(true) }),
  z.object({ ok: z.literal(false), reason: z.string() }),
]);

export type FileResult = z.infer<typeof fileResultSchema>;

export const tileResultSchema = z.discriminatedUnion("ok", [
  z.object({ dataUrl: z.string(), ok: z.literal(true) }),
  z.object({ ok: z.literal(false), reason: z.string() }),
]);

/** Who the extension saves for: the account signed in to the service, or where to sign in. */
export const sessionSchema = z.discriminatedUnion("state", [
  z.object({ email: z.string(), state: z.literal("signed-in") }),
  z.object({ loginUrl: z.string(), state: z.literal("signed-out") }),
  z.object({ reason: z.string(), state: z.literal("unreachable") }),
]);

export type Session = z.infer<typeof sessionSchema>;

export const saveResultSchema = z.discriminatedUnion("ok", [
  z.object({ id: z.string(), ok: z.literal(true), savedTo: z.enum(["account", "github"]) }),
  z.object({ ok: z.literal(false), reason: z.string(), signedOut: z.boolean().default(false) }),
]);

export type SaveResult = z.infer<typeof saveResultSchema>;

const tagSchema = z.object({ count: z.number(), name: z.string(), preview: z.string().nullable() });

export type Tag = z.infer<typeof tagSchema>;

export const tagsResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), tags: z.array(tagSchema) }),
  z.object({ ok: z.literal(false), reason: z.string() }),
]);

export type TagsResult = z.infer<typeof tagsResultSchema>;

/**
 * How a one-click save went: kept new (`saved`), already kept and now under the picked tag too
 * (`added`), or already kept there (`kept`); `url` opens it on the site.
 */
export const linkResultSchema = z.discriminatedUnion("ok", [
  z.object({
    name: z.string(),
    ok: z.literal(true),
    outcome: z.enum(["added", "kept", "saved"]),
    url: z.string(),
  }),
  z.object({ ok: z.literal(false), reason: z.string(), signedOut: z.boolean().default(false) }),
]);

export type LinkResult = z.infer<typeof linkResultSchema>;

/**
 * What the background asks of the posts script: open "Save to" for the post the page shows (the
 * toolbar icon on a Dribbble shot).
 */
export const postsMessageSchema = z.object({ type: z.literal("posts:pick") });

export type PostsMessage = z.infer<typeof postsMessageSchema>;

/**
 * What the background asks of the overlay it injected: open the inspect bar to pick a region, the
 * visible area or what was right-clicked (`start`), or open or close it from the toolbar icon
 * (`toggle`).
 */
export const overlayMessageSchema = z.discriminatedUnion("type", [
  z.object({
    src: z.string().optional(),
    tool: z.enum(["media", "page", "region", "visible"]),
    type: z.literal("overlay:start"),
  }),
  z.object({ type: z.literal("overlay:toggle") }),
]);

export type OverlayMessage = z.infer<typeof overlayMessageSchema>;

export type OverlayStart = Extract<OverlayMessage, { type: "overlay:start" }>;
