import {
  REFERENCE_MAX_FILE_BYTES,
  referenceFileKind,
} from "@repo/contract/reference/reference-schema";

import { toImagePixels } from "@repo/inspector/geometry";
import type { Rect } from "./messages.ts";

const EXTENSION_TYPES = new Map<string, string>([
  ["m4v", "video/mp4"],
  ["mov", "video/quicktime"],
  ["mp4", "video/mp4"],
  ["webm", "video/webm"],
]);

const loadImage = async (dataUrl: string) => {
  const response = await fetch(dataUrl);

  return await createImageBitmap(await response.blob());
};

const fitToUpload = async (
  source: CanvasImageSource,
  crop: { height: number; width: number; x: number; y: number },
) => {
  const fit: (scale: number) => Promise<File> = async (scale) => {
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(crop.width * scale)),
      Math.max(1, Math.round(crop.height * scale)),
    );

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Couldn't draw the screenshot.");
    }

    context.drawImage(
      source,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    const png = await canvas.convertToBlob({ type: "image/png" });

    if (png.size <= REFERENCE_MAX_FILE_BYTES) {
      return new File([png], "capture.png", { type: "image/png" });
    }

    const webp = await canvas.convertToBlob({ quality: 0.9, type: "image/webp" });

    if (webp.size <= REFERENCE_MAX_FILE_BYTES) {
      return new File([webp], "capture.webp", { type: "image/webp" });
    }

    return await fit(scale * 0.75);
  };

  return await fit(1);
};

/** Crops a screenshot of the visible tab to the selection, shrinking it until it fits the upload cap. */
export const cropScreenshot = async (dataUrl: string, rect: Rect, viewportWidth: number) => {
  const image = await loadImage(dataUrl);

  return await fitToUpload(image, toImagePixels(rect, viewportWidth, image.width));
};

/** One viewport screenshot of a full-page capture, and where the page was scrolled when it was taken. */
export interface PageTile {
  dataUrl: string;
  scrollY: number;
}

/**
 * Stitches viewport screenshots taken top to bottom into one image of the page, `height` CSS pixels
 * tall, then shrinks it to fit the upload cap.
 */
export const stitchPage = async (tiles: PageTile[], height: number, viewportWidth: number) => {
  const images = await Promise.all(tiles.map(async (tile) => await loadImage(tile.dataUrl)));
  const [first] = images;

  if (!first) {
    throw new Error("Nothing was captured.");
  }

  const ratio = first.width / viewportWidth;
  const canvas = new OffscreenCanvas(first.width, Math.max(1, Math.round(height * ratio)));
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Couldn't draw the page.");
  }

  for (const [index, image] of images.entries()) {
    const tile = tiles[index];

    if (tile) {
      context.drawImage(image, 0, Math.round(tile.scrollY * ratio));
    }
  }

  return await fitToUpload(canvas, { height: canvas.height, width: canvas.width, x: 0, y: 0 });
};

const fileName = (src: string, type: string) => {
  const last = new URL(src).pathname.split("/").at(-1) ?? "";

  return last.includes(".") ? last : `video.${type.split("/")[1] ?? "mp4"}`;
};

const typeFor = (src: string, contentType: string | null) => {
  const type = contentType?.split(";")[0]?.trim() ?? "";

  if (referenceFileKind(type) !== undefined) {
    return type;
  }

  const extension = new URL(src).pathname.split(".").at(-1)?.toLowerCase() ?? "";

  return EXTENSION_TYPES.get(extension);
};

/**
 * Downloads a picked video's file when it is a type and size the request accepts. Returns why
 * not otherwise, so the caller can fall back to recording a clip.
 */
export const downloadVideo = async (src: string) => {
  const controller = new AbortController();
  let response: Response;

  try {
    response = await fetch(src, { credentials: "omit", signal: controller.signal });
  } catch {
    return { ok: false, reason: "Couldn't download the video." } as const;
  }

  const type = typeFor(src, response.headers.get("content-type"));
  const length = Number(response.headers.get("content-length") ?? 0);

  if (
    !response.ok ||
    type === undefined ||
    referenceFileKind(type) !== "video" ||
    length > REFERENCE_MAX_FILE_BYTES
  ) {
    controller.abort();

    return { ok: false, reason: "The video file is too large or an unsupported type." } as const;
  }

  const blob = await response.blob();

  if (blob.size > REFERENCE_MAX_FILE_BYTES) {
    return { ok: false, reason: "The video file is too large." } as const;
  }

  return { file: new File([blob], fileName(src, type), { type }), ok: true } as const;
};
