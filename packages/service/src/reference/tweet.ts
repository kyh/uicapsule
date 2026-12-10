import { referenceExtension, referenceFileKind } from "@repo/contract/reference/reference-schema";
import { z } from "zod";

import { fetchPublic } from "./link-preview.ts";
import type { PublicFetch } from "./link-preview.ts";

const TWEET_HOSTS =
  /^(?:www\.|mobile\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx|twittpr)\.com$/iu;

const TWEET_PATH = /^\/(?:[^/]+\/)?(?:i\/web\/)?status(?:es)?\/(?<id>\d{1,20})(?:\/|$)/u;

/** The post id a link to an X post names, or null when it isn't one. */
export const tweetId = (link: string) => {
  try {
    const url = new URL(link);

    return TWEET_HOSTS.test(url.hostname)
      ? (TWEET_PATH.exec(url.pathname)?.groups?.id ?? null)
      : null;
  } catch {
    return null;
  }
};

interface TweetMedia {
  height: number | null;
  poster: string | null;
  sources: string[];
  type: "gif" | "photo" | "video";
  width: number | null;
}

export interface Tweet {
  author: { handle: string; name: string; url: string } | null;
  createdAt: string | null;
  id: string;
  media: TweetMedia[];
  text: string;
  url: string;
}

const JSON_LIMIT = 1024 * 1024;

/** The token the embed endpoint checks, derived from the id the way X's embed script does. */
export const syndicationToken = (id: string) =>
  ((Number(id) / 1e15) * Math.PI).toString(36).replaceAll(/(?:0+|\.)/gu, "");

const variantSchema = z.object({
  bitrate: z.number().optional(),
  content_type: z.string(),
  url: z.string(),
});

const mp4First = (variants: z.infer<typeof variantSchema>[]) =>
  variants
    .filter((variant) => variant.content_type === "video/mp4")
    .toSorted((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))
    .map((variant) => variant.url);

const photoSources = (url: string) => {
  const base = url.split("?")[0] ?? url;

  return [`${base}?name=orig`, `${base}?name=large`];
};

const syndicationMediaSchema = z.object({
  media_url_https: z.string(),
  original_info: z.object({ height: z.number(), width: z.number() }).partial().optional(),
  type: z.enum(["photo", "video", "animated_gif"]),
  url: z.string().optional(),
  video_info: z.object({ variants: z.array(variantSchema) }).optional(),
});

const syndicationCoreSchema = z.object({
  created_at: z.string().optional(),
  display_text_range: z.tuple([z.number(), z.number()]).optional(),
  entities: z
    .object({
      urls: z.array(z.object({ expanded_url: z.string(), url: z.string() })).optional(),
    })
    .optional(),
  id_str: z.string(),
  mediaDetails: z.array(syndicationMediaSchema).optional(),
  text: z.string(),
  user: z.object({ name: z.string(), screen_name: z.string() }).optional(),
});

const syndicationSchema = syndicationCoreSchema.extend({
  quoted_tweet: syndicationCoreSchema.optional(),
});

const ENTITIES = new Map([
  ["amp", "&"],
  ["gt", ">"],
  ["lt", "<"],
  ["quot", '"'],
]);

const syndicationText = ({
  display_text_range: range,
  entities,
  mediaDetails = [],
  text,
}: z.infer<typeof syndicationCoreSchema>) => {
  // oxlint-disable-next-line typescript/no-misused-spread -- X counts display_text_range in code points
  let shown = range ? [...text].slice(range[0], range[1]).join("") : text;

  for (const { url } of mediaDetails) {
    if (url !== undefined) {
      shown = shown.replaceAll(url, "");
    }
  }

  for (const { expanded_url: long, url: short } of entities?.urls ?? []) {
    shown = shown.replaceAll(short, long);
  }

  return shown
    .replaceAll(/&(?<name>amp|gt|lt|quot);/gu, (whole, name: string) => ENTITIES.get(name) ?? whole)
    .trim();
};

const syndicationMedia = (media: z.infer<typeof syndicationMediaSchema>[] = []) =>
  media.map<TweetMedia>(
    ({ media_url_https: image, original_info: size, type, video_info: video }) => ({
      height: size?.height ?? null,
      poster: type === "photo" ? null : image,
      sources: type === "photo" ? photoSources(image) : mp4First(video?.variants ?? []),
      type: type === "animated_gif" ? "gif" : type,
      width: size?.width ?? null,
    }),
  );

const authorOf = (user: { name: string; screen_name: string } | undefined) =>
  user
    ? { handle: user.screen_name, name: user.name, url: `https://x.com/${user.screen_name}` }
    : null;

const fromSyndication = async (id: string, options?: PublicFetch) => {
  const endpoint = new URL("https://cdn.syndication.twimg.com/tweet-result");

  endpoint.searchParams.set("id", id);
  endpoint.searchParams.set("lang", "en");
  endpoint.searchParams.set("token", syndicationToken(id));

  const { body } = await fetchPublic(
    endpoint.href,
    { accept: "application/json", limit: JSON_LIMIT },
    options,
  );

  const post = syndicationSchema.parse(JSON.parse(body.toString("utf-8")));
  const own = syndicationMedia(post.mediaDetails);
  const author = authorOf(post.user);

  return {
    author,
    createdAt: post.created_at ?? null,
    id: post.id_str,
    media: own.length > 0 ? own : syndicationMedia(post.quoted_tweet?.mediaDetails),
    text: syndicationText(post),
    url: `https://x.com/${author?.handle ?? "i"}/status/${post.id_str}`,
  } satisfies Tweet;
};

const fxMediaSchema = z.object({
  height: z.number().optional(),
  thumbnail_url: z.string().optional(),
  type: z.enum(["photo", "video", "gif"]),
  url: z.string(),
  variants: z.array(variantSchema).optional(),
  width: z.number().optional(),
});

const fxTweetSchema = z.object({
  author: z.object({ name: z.string(), screen_name: z.string() }).optional(),
  created_at: z.string().optional(),
  id: z.string(),
  media: z.object({ all: z.array(fxMediaSchema).optional() }).optional(),
  quote: z
    .object({ media: z.object({ all: z.array(fxMediaSchema).optional() }).optional() })
    .optional(),
  text: z.string(),
});

const fxMedia = (media: z.infer<typeof fxMediaSchema>[] = []) =>
  media.map<TweetMedia>(({ height, thumbnail_url: poster, type, url, variants, width }) => {
    const mp4s = mp4First(variants ?? []);
    const moving = mp4s.length > 0 ? mp4s : [url];

    return {
      height: height ?? null,
      poster: type === "photo" ? null : (poster ?? null),
      sources: type === "photo" ? photoSources(url) : moving,
      type,
      width: width ?? null,
    };
  });

const fromFxTwitter = async (id: string, options?: PublicFetch) => {
  const { body } = await fetchPublic(
    `https://api.fxtwitter.com/status/${id}`,
    { accept: "application/json", limit: JSON_LIMIT },
    options,
  );

  const post = fxTweetSchema.parse(
    z.object({ tweet: z.unknown() }).parse(JSON.parse(body.toString("utf-8"))).tweet,
  );

  const own = fxMedia(post.media?.all);
  const author = authorOf(post.author);

  return {
    author,
    createdAt: post.created_at ?? null,
    id: post.id,
    media: own.length > 0 ? own : fxMedia(post.quote?.media?.all),
    text: post.text.trim(),
    url: `https://x.com/${author?.handle ?? "i"}/status/${post.id}`,
  } satisfies Tweet;
};

/**
 * Reads an X post: its text, author and every photo and video, with each video's mp4 renditions,
 * which the page's own `og:` tags never give (they carry one poster frame). No paid X API: the public
 * embed endpoint X's own embeds and Vercel's react-tweet read (`cdn.syndication.twimg.com`) answers
 * first, and FxTwitter's free API stands in when it fails. A post with no media of its own lends
 * the media of the post it quotes. Throws when neither source can read it.
 */
export const readTweet = async (link: string, options?: PublicFetch) => {
  const id = tweetId(link);

  if (id === null) {
    throw new Error("This isn't a link to an X post");
  }

  try {
    return await fromSyndication(id, options);
  } catch (error) {
    console.error("[tweet] embed endpoint failed", error instanceof Error ? error.message : error);

    return await fromFxTwitter(id, options);
  }
};

/** A file a reference keeps from a post. */
export interface TweetFile {
  body: Buffer;
  contentType: string;
  name: string;
}

const VIDEO_TIMEOUT_MS = 60_000;

const firstReadable: (
  sources: string[],
  limit: number,
  options?: PublicFetch,
) => Promise<{ body: Buffer; contentType: string } | null> = async (sources, limit, options) => {
  const [source, ...rest] = sources;

  if (source === undefined) {
    return null;
  }

  const file = await fetchPublic(
    source,
    { accept: "image/*,video/*", limit, timeoutMs: VIDEO_TIMEOUT_MS },
    options,
  ).catch(() => null);

  if (file === null || referenceFileKind(file.contentType) === undefined) {
    return await firstReadable(rest, limit, options);
  }

  return { body: file.body, contentType: file.contentType };
};

const named = (file: { body: Buffer; contentType: string }, stem: string) => {
  const extension = referenceExtension(file.contentType);

  return extension === undefined ? null : { ...file, name: `${stem}${extension}` };
};

const MAX_TWEET_MEDIA = 4;

/**
 * Downloads a post's media as files a reference can keep, in the post's order: each photo at its
 * best size under `limit`, each video and GIF as its sharpest mp4 under `limit` (its poster when no
 * rendition fits). When every file is a video, the first one's poster comes first, as the save form
 * does with a recording, so the reference has a still to show and to send inline. A file that
 * can't be read is left out.
 */
export const tweetFiles = async (tweet: Tweet, limit: number, options?: PublicFetch) => {
  const files = await Promise.all(
    tweet.media.slice(0, MAX_TWEET_MEDIA).map(async (media, index) => {
      const stem = `tweet-${index + 1}`;
      const main = await firstReadable(media.sources, limit, options);

      if (main) {
        return named(main, stem);
      }

      const poster =
        media.poster === null ? null : await firstReadable([media.poster], limit, options);

      return poster ? named(poster, stem) : null;
    }),
  );

  const kept = files.filter((file): file is TweetFile => file !== null);
  const [first] = tweet.media;

  if (
    first?.poster === null ||
    first?.poster === undefined ||
    kept.length === 0 ||
    !kept.every((file) => file.contentType.startsWith("video/"))
  ) {
    return kept;
  }

  const poster = await firstReadable([first.poster], limit, options);
  const still = poster ? named(poster, "tweet-1-poster") : null;

  return still ? [still, ...kept] : kept;
};
