import { referenceExtension, referenceFileKind } from "@repo/contract/reference/reference-schema";

import { fetchPublic, openPublic } from "../link-preview.ts";
import type { PublicFetch } from "../link-preview.ts";
import type { PublicResponse } from "../pinned-send.ts";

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

const IMPORT_MEMORY_BYTES = 64 * 1024 * 1024;

const STREAM_MAX_BYTES = 100 * 1024 * 1024;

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

type Deadline = (ms: number) => AbortSignal;

const afterMs: Deadline = (ms) => AbortSignal.timeout(ms);

const onAbort = (signal: AbortSignal, expire: () => void) => {
  if (signal.aborted) {
    expire();
  }

  signal.addEventListener("abort", expire, { once: true });

  return () => {
    signal.removeEventListener("abort", expire);
  };
};

interface Timer {
  stop?: () => void;
}

interface StreamLimits {
  deadline: Deadline;
  maxBytes: number;
  timeoutMs: number;
}

const declaredSize = (response: PublicResponse) => {
  const length = Number(response.headers.get("content-length"));

  return Number.isFinite(length) && length > 0 ? length : null;
};

const limitedFromFirstRead = (
  body: ReadableStream<Uint8Array>,
  abort: AbortController,
  { deadline, maxBytes, timeoutMs }: StreamLimits,
) => {
  const reader = body.getReader();
  const timer: Timer = {};
  let read = 0;

  const stopTimer = () => {
    timer.stop?.();
  };

  return new ReadableStream<Uint8Array>(
    {
      cancel: async (reason) => {
        stopTimer();
        await reader.cancel(reason);
      },
      pull: async (controller) => {
        timer.stop ??= onAbort(deadline(timeoutMs), () => {
          abort.abort(new Error("The video took too long to copy"));
        });

        const { done, value } = await reader.read();

        if (done) {
          stopTimer();
          controller.close();

          return;
        }

        read += value.byteLength;

        if (read > maxBytes) {
          const tooBig = new Error(`The video is over ${maxBytes} bytes`);

          stopTimer();
          abort.abort(tooBig);
          await reader.cancel(tooBig).catch(() => null);
          controller.error(tooBig);

          return;
        }

        controller.enqueue(value);
      },
    },
    { highWaterMark: 0 },
  );
};

const openStream = async (source: string, limits: StreamLimits, options?: PublicFetch) => {
  const abort = new AbortController();

  const stopOpening = onAbort(limits.deadline(MEDIA_TIMEOUT_MS), () => {
    abort.abort(new Error("The video didn't answer in time"));
  });

  const opened = await openPublic(source, { accept: ACCEPT, signal: abort.signal }, options)
    .catch(() => null)
    .finally(stopOpening);

  if (opened === null) {
    return null;
  }

  const { body } = opened.response;
  const size = declaredSize(opened.response);

  if (
    body === null ||
    referenceFileKind(opened.contentType) !== "video" ||
    (size !== null && size > limits.maxBytes)
  ) {
    await body?.cancel();

    return null;
  }

  return { body: limitedFromFirstRead(body, abort, limits), contentType: opened.contentType };
};

const firstReadable: (
  sources: string[],
  read: (source: string) => Promise<Opened | null>,
) => Promise<Opened | null> = async (sources, read) => {
  const [source, ...rest] = sources;

  if (source === undefined) {
    return null;
  }

  return (await read(source)) ?? (await firstReadable(rest, read));
};

const named = (file: Opened, stem: string) => {
  const extension = referenceExtension(file.contentType);

  return extension === undefined ? null : { ...file, name: `${stem}${extension}` };
};

const isVideo = (file: SourceFile) => file.contentType.startsWith("video/");

const sizeOf = (file: SourceFile) => (Buffer.isBuffer(file.body) ? file.body.byteLength : 0);

interface MediaOptions extends PublicFetch {
  deadline?: Deadline;
  memoryBytes?: number;
  streamMaxBytes?: number;
  streamTimeoutMs?: number;
}

interface Reading {
  maxBytes: number | null;
  options: PublicFetch;
  stream: StreamLimits;
}

interface Read {
  files: SourceFile[];
  left: number;
}

const readWholeWithin = async (sources: string[], left: number, { maxBytes, options }: Reading) => {
  const limit = Math.min(maxBytes ?? left, left);

  return limit > 0
    ? await firstReadable(sources, async (source) => await readWhole(source, limit, options))
    : null;
};

const readOne = async (media: SourceMedia, stem: string, left: number, reading: Reading) => {
  const main =
    reading.maxBytes === null && media.kind === "video"
      ? await firstReadable(
          media.sources,
          async (source) => await openStream(source, reading.stream, reading.options),
        )
      : await readWholeWithin(media.sources, left, reading);

  if (main) {
    return named(main, stem);
  }

  const poster =
    media.poster === null ? null : await readWholeWithin([media.poster], left, reading);

  return poster ? named(poster, stem) : null;
};

const readEach: (
  media: SourceMedia[],
  index: number,
  read: Read,
  reading: Reading,
) => Promise<Read> = async (media, index, read, reading) => {
  const [first, ...rest] = media;

  if (first === undefined) {
    return read;
  }

  const file = await readOne(first, `media-${index + 1}`, read.left, reading);

  const next =
    file === null ? read : { files: [...read.files, file], left: read.left - sizeOf(file) };

  return await readEach(rest, index + 1, next, reading);
};

/**
 * Downloads a post's media as files a reference can keep, in the post's order and four at most, one
 * after another. With a `maxBytes` cap, each is read whole at its best rendition under it, a video
 * falling back to its still when none fits. With no cap (`null`), a video streams at its best
 * rendition, to be written straight to storage without being held in memory (its `streamTimeoutMs`,
 * 240s, counts from its first read, not from when it opened), up to `streamMaxBytes` (100 MiB): a
 * rendition that says it is larger is passed over like one that can't be read, and one that runs
 * past it mid-copy errors its stream, so the upload never completes and keeps nothing. An image is read
 * whole. What is read whole shares one budget per import (`memoryBytes`, 64 MiB): each file is read
 * at its best rendition within what is left, and one that doesn't fit is left out. When every file
 * is a video, the first one's still comes first, as the save form does with a recording, so the
 * reference has an image to show and to send inline. A file that can't be read is left out.
 */
export const mediaFiles = async (
  post: Pick<SourcePost, "media">,
  maxBytes: number | null,
  {
    deadline = afterMs,
    memoryBytes = IMPORT_MEMORY_BYTES,
    streamMaxBytes = STREAM_MAX_BYTES,
    streamTimeoutMs = STREAM_TIMEOUT_MS,
    ...options
  }: MediaOptions = {},
) => {
  const reading = {
    maxBytes,
    options,
    stream: { deadline, maxBytes: streamMaxBytes, timeoutMs: streamTimeoutMs },
  } satisfies Reading;

  const read = await readEach(
    post.media.slice(0, MAX_MEDIA),
    0,
    { files: [], left: memoryBytes },
    reading,
  );

  const [first] = post.media;

  if (
    first?.poster === null ||
    first?.poster === undefined ||
    read.files.length === 0 ||
    !read.files.every(isVideo)
  ) {
    return read.files;
  }

  const poster = await readWholeWithin([first.poster], read.left, reading);
  const still = poster ? named(poster, "media-1-poster") : null;

  return still ? [still, ...read.files] : read.files;
};
