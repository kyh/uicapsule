import "server-only";

import { assetsUrl, putFile } from "../storage/blob.ts";
import type { FrameSheets } from "./video-frames.ts";

const CUT_TIMEOUT_MS = 40_000;

const READ_TIMEOUT_MS = 10_000;

const SHEET_TYPE = "image/jpeg";

const keysOf = (key: string) => ({
  moment: `${key}.moment.jpg`,
  overview: `${key}.overview.jpg`,
});

const readSheet = async (key: string) => {
  const response = await fetch(`${assetsUrl()}/${key}`, {
    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
  });

  return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
};

/** The frame sheets already cut from the stored video at `key`, or null when there are none. */
export const storedVideoSheets = async (key: string) => {
  const keys = keysOf(key);

  try {
    const overview = await readSheet(keys.overview);

    return overview === null
      ? null
      : ({ moment: await readSheet(keys.moment), overview } satisfies FrameSheets);
  } catch {
    return null;
  }
};

const store = async (key: string, { moment, overview }: FrameSheets) => {
  const keys = keysOf(key);

  try {
    if (moment !== null) {
      await putFile(keys.moment, moment, SHEET_TYPE);
    }

    await putFile(keys.overview, overview, SHEET_TYPE);
  } catch (error) {
    console.error("[reference] frame sheets not stored", key, error);
  }
};

/**
 * The frame sheets of the stored video at Blob key `key`: those kept beside it, else cut from it now
 * and kept for next time. They are named after the video, not listed among a reference's files, so
 * whatever deletes the reference's folder takes them too, and a video saved before sheets existed
 * gets its own the first time an agent opens it. The overview is written last: once it is there,
 * both are. Null when the video can't be read or decoded in time. The decoder, a 60MB native addon,
 * is loaded only to cut, since pages that never do import this too.
 */
export const videoSheets = async (key: string) => {
  const kept = await storedVideoSheets(key);

  if (kept !== null) {
    return kept;
  }

  try {
    const { cutFrameSheets, videoAt } = await import("./video-frames.ts");

    const sheets = await cutFrameSheets(
      videoAt(`${assetsUrl()}/${key}`),
      AbortSignal.timeout(CUT_TIMEOUT_MS),
    );

    if (sheets !== null) {
      await store(key, sheets);
    }

    return sheets;
  } catch (error) {
    console.error("[reference] video not cut into frames", key, error);

    return null;
  }
};

/** `videoSheets` by the address a reference's file is served at. Null for one that isn't ours. */
export const videoSheetsAt = async (url: string) => {
  const base = `${assetsUrl()}/`;

  return url.startsWith(base) ? await videoSheets(url.slice(base.length)) : null;
};
