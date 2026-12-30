import "@napi-rs/webcodecs/polyfill";
import { Input, MATROSKA, MP4, QTFF, UrlSource, VideoSampleSink, WEBM } from "mediabunny";
import type { InputVideoTrack, Source, VideoSample } from "mediabunny";

import { composeSheet, sheetCell } from "./frame-sheet.ts";
import type { DisplaySize } from "./frame-sheet.ts";
import { momentTimes, overviewTimes } from "./frame-times.ts";
import type { Change } from "./frame-times.ts";

/** A video's frames as an agent can look at them: the whole clip, and its busiest moment up close, when it has one. */
export interface FrameSheets {
  moment: Buffer | null;
  overview: Buffer;
}

const MAX_RETRIES = 2;

const SCAN_SECONDS = 30;

const SCAN_STEP = 1 / 15;

const SCAN_COLUMNS = 96;

const SCAN_ROWS = 54;

const CHANGED_LEVEL = 12;

const MAX_PIXELS = 4096 * 2304;

const pixelsOf = async (sample: VideoSample) => {
  const pixels = new Uint8Array(sample.allocationSize({ format: "RGBA" }));
  await sample.copyTo(pixels, { format: "RGBA" });

  return pixels;
};

const thumbnail = async (sample: VideoSample) => {
  const pixels = await pixelsOf(sample);
  const { height, width } = sample.visibleRect;

  return Uint8Array.from({ length: SCAN_COLUMNS * SCAN_ROWS }, (_, index) => {
    const x = Math.floor((((index % SCAN_COLUMNS) + 0.5) * width) / SCAN_COLUMNS);
    const y = Math.floor(((Math.floor(index / SCAN_COLUMNS) + 0.5) * height) / SCAN_ROWS);

    return pixels[(y * width + x) * 4 + 1] ?? 0;
  });
};

const shareChanged = (before: Uint8Array, after: Uint8Array) =>
  after.filter((level, index) => Math.abs(level - (before[index] ?? level)) > CHANGED_LEVEL)
    .length / after.length;

const scan = async (sink: VideoSampleSink, first: number) => {
  const changes: Change[] = [];
  let before: Uint8Array | null = null;
  let due = first;

  for await (const sample of sink.samples(first, first + SCAN_SECONDS)) {
    try {
      if (sample.timestamp + 0.001 >= due) {
        const after = await thumbnail(sample);

        changes.push({
          at: sample.timestamp,
          changed: before === null ? 0 : shareChanged(before, after),
        });

        before = after;
        due = sample.timestamp + SCAN_STEP;
      }
    } finally {
      sample.close();
    }
  }

  return changes;
};

const sheetAt = async (
  sink: VideoSampleSink,
  times: number[],
  { first, size }: { first: number; size: DisplaySize },
) => {
  const frames: { at: number; cell: Buffer }[] = [];
  let shown: number | null = null;

  for await (const sample of sink.samplesAtTimestamps(times)) {
    if (sample === null) {
      continue;
    }

    try {
      if (sample.timestamp !== shown) {
        shown = sample.timestamp;

        const frame = {
          at: sample.timestamp - first,
          height: sample.visibleRect.height,
          pixels: await pixelsOf(sample),
          rotation: sample.rotation,
          width: sample.visibleRect.width,
        };

        frames.push({ at: frame.at, cell: await sheetCell(frame, size) });
      }
    } finally {
      sample.close();
    }
  }

  return frames.length === 0 ? null : await composeSheet(frames, size);
};

const cut = async (track: InputVideoTrack) => {
  const size = { height: await track.getDisplayHeight(), width: await track.getDisplayWidth() };

  if (size.height * size.width > MAX_PIXELS || !(await track.canDecode())) {
    return null;
  }

  const sink = new VideoSampleSink(track);
  const first = await track.getFirstTimestamp();
  const end = await track.computeDuration();
  const lastSample = await sink.getSample(end);
  const last = lastSample?.timestamp ?? end;
  lastSample?.close();

  const overview = await sheetAt(sink, overviewTimes(first, last), { first, size });

  if (overview === null) {
    return null;
  }

  const times = momentTimes(await scan(sink, first), first, last);
  const moment = times === null ? null : await sheetAt(sink, times, { first, size });

  return { moment, overview } satisfies FrameSheets;
};

/** A video on the web, read by the byte range as its frames are needed. */
export const videoAt = (url: string) =>
  new UrlSource(url, {
    getRetryDelay: (attempts) => (attempts < MAX_RETRIES ? 0.5 : null),
  });

/**
 * Cuts a video into sheets of timed stills, so a model that only sees images can read its motion.
 * The overview is spread over the whole clip; the moment is 16 frames 50ms apart from where the most
 * moves in its first 30 seconds, as far as every frame is decoded to find it. Null when it holds no video this can decode. Stops, and lets go of
 * the file, once `signal` aborts.
 */
export const cutFrameSheets = async (source: Source, signal: AbortSignal) => {
  const input = new Input({ formats: [MP4, QTFF, WEBM, MATROSKA], source });

  const stop = () => {
    input.dispose();
  };

  signal.addEventListener("abort", stop, { once: true });

  try {
    signal.throwIfAborted();

    const track = await input.getPrimaryVideoTrack();

    return track === null ? null : await cut(track);
  } finally {
    signal.removeEventListener("abort", stop);
    input.dispose();
  }
};
