import { z } from "zod";

import { captureIdSchema } from "../capture/capture-schema";

export const queueStatusSchema = z.enum(["queued", "building", "built", "failed", "declined"]);

export const queueFilterSchema = z.object({ status: queueStatusSchema.default("queued") });

export const submissionStatusSchema = z.enum(["on_review", "featured", "rejected"]);

export const submissionFilterSchema = z.object({
  status: submissionStatusSchema.default("on_review"),
});

export const declineSchema = z.object({
  id: captureIdSchema,
  reason: z.string().trim().max(500).optional(),
});

const coverKeySchema = z
  .string()
  .regex(/^[\w/-][\w./-]{0,199}\.(?:mp4|webm|png|jpe?g|webp|gif)$/u, {
    message: "A Blob key ending in an image or video extension",
  })
  .refine((key) => !key.split("/").includes(".."), { message: "No .. segments" });

export const reviewSchema = z.discriminatedUnion("status", [
  z.object({
    componentId: z.string().min(1),
    cover: coverKeySchema.optional(),
    status: z.literal("featured"),
  }),
  z.object({
    componentId: z.string().min(1),
    feedback: z.string().trim().min(1).max(1000),
    status: z.literal("rejected"),
  }),
]);

export type ReviewInput = z.infer<typeof reviewSchema>;
