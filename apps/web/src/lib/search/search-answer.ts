import { z } from "zod";

const cardSchema = z.object({
  cover: z.object({ type: z.enum(["image", "video"]), url: z.string() }).optional(),
  frame: z.string().optional(),
  href: z.string(),
  label: z.string(),
});

/**
 * One result as `/api/search` answers it. A featured component is named by its `slug`, whose card the
 * page already has; an account's component or capture brings its own (`card`).
 */
export const searchAnswerSchema = z.object({
  card: cardSchema.optional(),
  name: z.string(),
  slug: z.string(),
  tags: z.array(z.string()),
});

export type SearchAnswer = z.infer<typeof searchAnswerSchema>;
