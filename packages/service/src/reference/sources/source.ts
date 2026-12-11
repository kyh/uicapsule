import { referenceExtension, referenceFileKind } from "@repo/contract/reference/reference-schema";

import { fetchPublic } from "../link-preview.ts";
import type { PublicFetch } from "../link-preview.ts";

/** One image or video a source shows: where to read it, best first, and a still for a video. */
export interface SourceMedia {
  height: number | null;
  kind: "image" | "video";
  poster: string | null;
  sources: string[];
  width: number | null;
}

/** What a link holds, read the same way whatever site it is on. */
export interface SourcePost {
  author: { name: string; url: string } | null;
  media: SourceMedia[];
  source: string;
  text: string;
  title: string;
  url: string;
}

/**
 * A site a reference can be saved from. `matches` says whether a link is one of its own; `read`
 * returns the post's text, author and media without downloading any of it. Add a site by
 * writing one of these and listing it in `read-link.ts`.
 */
export interface LinkSource {
  matches: (url: URL) => boolean;
  name: string;
  read: (url: URL, options?: PublicFetch) => Promise<SourcePost>;
}

/** A file a reference keeps from a source. */
export interface SourceFile {
  body: Buffer;
  contentType: string;
  name: string;
}

const MEDIA_TIMEOUT_MS = 60_000;

const MAX_MEDIA = 4;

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
    { accept: "image/*,video/*", limit, timeoutMs: MEDIA_TIMEOUT_MS },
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

/**
 * Downloads a post's media as files a reference can keep, in the post's order and four at most:
 * each at its best rendition under `limit`, a video falling back to its still when none fits.
 * When every file is a video, the first one's still comes first, as the save form does with a
 * recording, so the reference has an image to show and to send inline. A file that can't be read
 * is left out.
 */
export const mediaFiles = async (post: SourcePost, limit: number, options?: PublicFetch) => {
  const files = await Promise.all(
    post.media.slice(0, MAX_MEDIA).map(async (media, index) => {
      const stem = `media-${index + 1}`;
      const main = await firstReadable(media.sources, limit, options);

      if (main) {
        return named(main, stem);
      }

      const poster =
        media.poster === null ? null : await firstReadable([media.poster], limit, options);

      return poster ? named(poster, stem) : null;
    }),
  );

  const kept = files.filter((file): file is SourceFile => file !== null);
  const [first] = post.media;

  if (
    first?.poster === null ||
    first?.poster === undefined ||
    kept.length === 0 ||
    !kept.every((file) => file.contentType.startsWith("video/"))
  ) {
    return kept;
  }

  const poster = await firstReadable([first.poster], limit, options);
  const still = poster ? named(poster, "media-1-poster") : null;

  return still ? [still, ...kept] : kept;
};
