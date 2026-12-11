import { z } from "zod";

const MAX_MEDIA = 8;

const MAX_META = 40;

const webUrl = (value: string) => {
  if (value.length > 2000) {
    return false;
  }

  try {
    const url = new URL(value);

    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

const urlListSchema = z
  .array(z.string())
  .max(50)
  .transform((urls) => urls.filter(webUrl).slice(0, 8));

const optionalUrlSchema = z
  .string()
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
    .object({ name: z.string().trim(), url: z.string().trim() })
    .nullable()
    .default(null)
    .transform((author) =>
      author !== null && author.name !== ""
        ? {
            name: author.name.slice(0, 80),
            url: author.url.length <= 500 && webUrl(author.url) ? author.url : "",
          }
        : null,
    ),
  media: z
    .array(capturedMediaSchema)
    .max(50)
    .default([])
    .transform((media) =>
      media.filter((item) => item.sources.length > 0 || item.poster !== null).slice(0, MAX_MEDIA),
    ),
  meta: z
    .record(z.string(), z.string())
    .default({})
    .transform((meta) =>
      Object.fromEntries(
        Object.entries(meta)
          .filter(([key]) => key.length <= 64)
          .slice(0, MAX_META)
          .map(([key, value]) => [key, value.slice(0, 1000)]),
      ),
    ),
  publishedAt: z
    .string()
    .nullable()
    .default(null)
    .transform((value) => value?.slice(0, 40) ?? null),
  site: z.string().trim().min(1).max(40),
  text: z
    .string()
    .default("")
    .transform((text) => text.slice(0, 4000)),
  title: z
    .string()
    .trim()
    .default("")
    .transform((title) => title.slice(0, 200)),
  url: z.url(),
});

export type CapturedPost = z.infer<typeof capturedPostSchema>;
