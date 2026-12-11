import { z } from "zod";

const MAX_MEDIA = 8;

const MAX_META = 40;

const webUrl = (value: string) => {
  try {
    const url = new URL(value);

    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

const urlListSchema = z
  .array(z.string().max(2000))
  .max(8)
  .transform((urls) => urls.filter(webUrl));

const optionalUrlSchema = z
  .string()
  .max(2000)
  .nullable()
  .default(null)
  .transform((url) => (url !== null && webUrl(url) ? url : null));

const capturedMediaSchema = z.object({
  kind: z.enum(["image", "video"]),
  poster: optionalUrlSchema,
  sources: urlListSchema,
});

/**
 * What the extension read off the page a reference was saved from, raw: the site's post (on X, the
 * post's text, author and media), or any page's own tags. `site` names the reader that read it
 * (`x`, or `page` for any other page). Media URLs that aren't http(s), such as a video's `blob:`
 * stream, are dropped, so a video may arrive with only its still; the server reads the site for the
 * rest. `meta` keeps the page's `og:`, `twitter:` and `article:` tags as they were.
 */
export const capturedPostSchema = z.object({
  author: z
    .object({ name: z.string().trim().max(80), url: z.string().trim().max(500) })
    .nullable()
    .default(null)
    .transform((author) =>
      author !== null && author.name !== ""
        ? { ...author, url: webUrl(author.url) ? author.url : "" }
        : null,
    ),
  media: z
    .array(capturedMediaSchema)
    .max(MAX_MEDIA)
    .default([])
    .transform((media) => media.filter((item) => item.sources.length > 0 || item.poster !== null)),
  meta: z
    .record(z.string().max(64), z.string().max(1000))
    .default({})
    .refine((meta) => Object.keys(meta).length <= MAX_META, {
      message: `At most ${MAX_META} meta tags`,
    }),
  publishedAt: z.string().max(40).nullable().default(null),
  site: z.string().trim().min(1).max(40),
  text: z.string().max(4000).default(""),
  title: z.string().trim().max(200).default(""),
  url: z.url(),
});

export type CapturedPost = z.infer<typeof capturedPostSchema>;
