import { z } from "zod";
import {
  MAX_REFERENCE_LINKS,
  referenceFieldsSchema,
  referenceTagsSchema,
  splitTags,
} from "@repo/contract/reference/reference-schema";

/** The non-blank lines of a textarea, trimmed. */
export const splitLines = (value: string) =>
  value
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * The reference form's fields as typed: the contract's fields, with links and tags as the text
 * the inputs hold, and blanks allowed where the server fills them in.
 */
export const requestFormSchema = referenceFieldsSchema
  .omit({ author: true, links: true, source: true, tags: true })
  .extend({
    author: z.object({
      name: z.string().trim().max(80),
      url: z
        .string()
        .trim()
        .max(500)
        .refine((url) => !url || z.url().safeParse(url).success, { message: "A full URL" }),
    }),
    name: z.string().trim().max(80),
    tags: z.string().refine((value) => referenceTagsSchema.safeParse(splitTags(value)).success, {
      message: "Up to 10 tags, each with a letter or digit, under 32 characters",
    }),
    website: z.string().max(200),
    links: z
      .string()
      .refine((value) => splitLines(value).length <= MAX_REFERENCE_LINKS, {
        message: `At most ${MAX_REFERENCE_LINKS} links`,
      })
      .refine((value) => splitLines(value).every((line) => z.url().safeParse(line).success), {
        message: "One full URL per line",
      }),
  });

export type RequestFormValues = z.infer<typeof requestFormSchema>;
