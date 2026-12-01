import * as z from "zod/mini";

import { controlValuesPayloadSchema, previewControlsSchema } from "./preview-controls.ts";

/**
 * Sandbox flags for a local component preview, applied twice: as the preview document's
 * `Content-Security-Policy: sandbox` (so it holds even when the URL is opened top-level) and
 * as the embedding `<iframe sandbox>`. No `allow-same-origin`, so the preview runs on an opaque
 * origin with no cookies or storage of the site that serves it.
 */
export const PREVIEW_SANDBOX =
  "allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-downloads";

/** Permissions a preview may ask for: the `allow` attribute of its iframe. */
export const PREVIEW_ALLOW = "camera; microphone; clipboard-write; fullscreen";

const label = z.string().check(z.maxLength(200));

const pickedSelectionSchema = z.discriminatedUnion("kind", [
  z.object({
    height: z.number(),
    kind: z.literal("element"),
    label,
    selector: z.string().check(z.maxLength(1000)),
    text: label,
    width: z.number(),
  }),
  z.object({
    height: z.number(),
    kind: z.literal("area"),
    target: z.nullable(label),
    width: z.number(),
  }),
  z.object({ kind: z.literal("visible") }),
]);

const pickedMarkSchema = z.object({
  kind: z.enum(["arrow", "pen", "text"]),
  target: z.nullable(label),
  text: z.string().check(z.maxLength(2000)),
});

const inspectPickSchema = z.object({
  marks: z.array(pickedMarkSchema).check(z.maxLength(100)),
  selection: pickedSelectionSchema,
});

export type InspectPick = z.infer<typeof inspectPickSchema>;

const parentMessageSchema = z.discriminatedUnion("type", [
  z.object({ enabled: z.boolean(), type: z.literal("uicapsule:inspect") }),
  z.object({
    type: z.literal("uicapsule:props"),
    values: controlValuesPayloadSchema,
  }),
]);

export type ParentMessage = z.infer<typeof parentMessageSchema>;

const frameMessageSchema = z.discriminatedUnion("type", [
  z.object({
    // oxlint-disable-next-line promise/valid-params -- z.catch is zod's fallback schema, not Promise#catch
    controls: z.catch(z.nullable(previewControlsSchema), null),
    type: z.literal("uicapsule:ready"),
  }),
  z.object({ pick: inspectPickSchema, type: z.literal("uicapsule:inspect-pick") }),
  z.object({ type: z.literal("uicapsule:inspect-close") }),
]);

export type FrameMessage = z.infer<typeof frameMessageSchema>;

/** A message the site sent into a preview frame, or null for anything else. */
export const parseParentMessage = (event: MessageEvent) => {
  const parsed = parentMessageSchema.safeParse(event.data);

  return parsed.success ? parsed.data : null;
};

/** A message a preview frame sent to the site, or null for anything else. */
export const parseFrameMessage = (event: MessageEvent) => {
  const parsed = frameMessageSchema.safeParse(event.data);

  return parsed.success ? parsed.data : null;
};

/** Where a local component's preview document lives: the preview origin, else this one. */
export const previewFrameSrc = (slug: string, origin = process.env.NEXT_PUBLIC_PREVIEW_URL) =>
  `${origin ?? ""}/preview-frame/${encodeURIComponent(slug)}`;
