import { referenceExtension, referenceFileKind } from "@repo/contract/reference/reference-schema";

import { fetchPublic, openPublic } from "../link-preview.ts";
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

/** A file a reference keeps from a source: read whole, or, for a video with no size cap, a stream. */
export interface SourceFile {
  body: Buffer | ReadableStream<Uint8Array>;
  contentType: string;
  name: string;
}

const MEDIA_TIMEOUT_MS = 60_000;

const STREAM_TIMEOUT_MS = 240_000;

const UNCAPPED_IMAGE_BYTES = 64 * 1024 * 1024;

const MAX_MEDIA = 4;

const ACCEPT = "image/*,video/*";

type Opened = Omit<SourceFile, "name">;

const readWhole = async (source: string, limit: number, options?: PublicFetch) => {
  const file = await fetchPublic(
    source,
    { accept: ACCEPT, limit, timeoutMs: MEDIA_TIMEOUT_MS },
    options,
  ).catch(() => null);

  return file === null || referenceFileKind(file.contentType) === undefined
    ? null
    : { body: file.body, contentType: file.contentType };
};

const openStream = async (source: string, options?: PublicFetch) => {
  const opened = await openPublic(
    source,
    { accept: ACCEPT, timeoutMs: STREAM_TIMEOUT_MS },
    options,
  ).catch(() => null);

  if (opened === null) {
    return null;
  }

  const { body } = opened.response;

  if (body === null || referenceFileKind(opened.contentType) !== "video") {
    await body?.cancel();

    return null;
  }

  return { body, contentType: opened.contentType };
};

const firstReadable: (
  sources: string[],
  stream: boolean,
  limit: number,
  options?: PublicFetch,
) => Promise<Opened | null> = async (sources, stream, limit, options) => {
  const [source, ...rest] = sources;

  if (source === undefined) {
    return null;
  }

  const file = stream ? await openStream(source, options) : await readWhole(source, limit, options);

  return file ?? (await firstReadable(rest, stream, limit, options));
};

const named = (file: Opened, stem: string) => {
  const extension = referenceExtension(file.contentType);

  return extension === undefined ? null : { ...file, name: `${stem}${extension}` };
};

const isVideo = (file: SourceFile) => file.contentType.startsWith("video/");

/**
 * Downloads a post's media as files a reference can keep, in the post's order and four at most.
 * With a `maxBytes` cap, each is read whole at its best rendition under it, a video falling back to
 * its still when none fits. With no cap (`null`), a video streams at its best rendition, to be
 * written straight to storage without being held in memory, and an image is read whole. When every
 * file is a video, the first one's still comes first, as the save form does with a recording, so the
 * reference has an image to show and to send inline. A file that can't be read is left out.
 */
export const mediaFiles = async (
  post: Pick<SourcePost, "media">,
  maxBytes: number | null,
  options?: PublicFetch,
) => {
  const limit = maxBytes ?? UNCAPPED_IMAGE_BYTES;

  const files = await Promise.all(
    post.media.slice(0, MAX_MEDIA).map(async (media, index) => {
      const stem = `media-${index + 1}`;
      const stream = maxBytes === null && media.kind === "video";
      const main = await firstReadable(media.sources, stream, limit, options);

      if (main) {
        return named(main, stem);
      }

      const poster =
        media.poster === null ? null : await firstReadable([media.poster], false, limit, options);

      return poster ? named(poster, stem) : null;
    }),
  );

  const kept = files.filter((file): file is SourceFile => file !== null);
  const [first] = post.media;

  if (
    first?.poster === null ||
    first?.poster === undefined ||
    kept.length === 0 ||
    !kept.every(isVideo)
  ) {
    return kept;
  }

  const poster = await firstReadable([first.poster], false, limit, options);
  const still = poster ? named(poster, "media-1-poster") : null;

  return still ? [still, ...kept] : kept;
};
