import sharp from "sharp";

import { SHEET_FRAMES } from "./frame-times.ts";

/** One frame of a video: its pixels, upright and RGBA, and when it shows, in seconds. */
export interface Frame {
  at: number;
  height: number;
  pixels: Uint8Array;
  /** Clockwise degrees to turn the pixels to stand them up. */
  rotation: number;
  width: number;
}

/** A video's size as it is watched: turned upright, its pixels square. */
export interface DisplaySize {
  height: number;
  width: number;
}

const COLUMNS = 4;

const CELL = 384;

const GAP = 6;

const LABEL = 26;

const GLYPH_WIDTH = 13;

const GLYPHS = new Map([
  ["0", "M5 1C2.6 1 1.5 3.6 1.5 7S2.6 13 5 13 8.5 10.4 8.5 7 7.4 1 5 1Z"],
  ["1", "M2.5 3.5L5.5 1V13"],
  ["2", "M1.5 4C1.5 2.2 3 1 5 1S8.5 2.2 8.5 4.2C8.5 7 1.5 9.5 1.5 13H8.5"],
  ["3", "M1.5 1H8L4.5 5.8C7 5.8 8.5 7.2 8.5 9.4S7 13 4.8 13C3 13 1.8 12.2 1.3 10.8"],
  ["4", "M6.5 13V1L1 9.5H9"],
  [
    "5",
    "M8 1H2.5L2 6.3C2.8 5.6 3.8 5.3 4.8 5.3 7 5.3 8.5 6.9 8.5 9.1S7 13 4.7 13C3 13 1.8 12.2 1.3 10.9",
  ],
  ["6", "M7.5 1.3C4 2 1.5 5 1.5 9 1.5 11.5 3 13 5 13S8.5 11.4 8.5 9.2 7 5.5 5 5.5 1.7 7 1.5 9"],
  ["7", "M1.5 1H8.5L4 13"],
  [
    "8",
    "M5 6.5C3 6.5 2 5.3 2 3.8S3.2 1 5 1 8 2.3 8 3.8 7 6.5 5 6.5C2.8 6.5 1.5 8 1.5 9.8S2.8 13 5 13 8.5 11.6 8.5 9.8 7.2 6.5 5 6.5Z",
  ],
  ["9", "M2.5 12.7C6 12 8.5 9 8.5 5 8.5 2.5 7 1 5 1S1.5 2.6 1.5 4.8 3 8.5 5 8.5 8.3 7 8.5 5"],
  [".", "M5 12.6V13"],
  [
    "s",
    "M7.7 6.4C7.2 5.5 6.3 5 5 5 3.4 5 2.4 5.8 2.4 7 2.4 9.8 7.9 8.2 7.9 11 7.9 12.2 6.7 13 5 13 3.6 13 2.5 12.5 2 11.5",
  ],
]);

// WARNING: a deployed function has no fonts, so SVG text would render as empty boxes; the digits are drawn as strokes instead.
const label = (seconds: number, x: number, y: number) => {
  const text = `${seconds.toFixed(2)}s`;

  return Array.from({ length: text.length }, (_, index) => {
    const strokes = GLYPHS.get(text.charAt(index)) ?? "";

    return `<path transform="translate(${x + 4 + index * GLYPH_WIDTH} ${y + 6})" d="${strokes}"/>`;
  }).join("");
};

const cellOf = ({ height, width }: DisplaySize) => {
  const scale = CELL / Math.max(height, width);

  return {
    height: Math.max(1, Math.round(height * scale)),
    width: Math.max(1, Math.round(width * scale)),
  };
};

/** Scales one frame to its cell, upright, so a sheet never holds every frame at full size. */
export const sheetCell = async ({ height, pixels, rotation, width }: Frame, size: DisplaySize) => {
  const cell = cellOf(size);

  const upright = await sharp(pixels, { raw: { channels: 4, height, width } })
    .rotate(rotation)
    .removeAlpha()
    .toBuffer({ resolveWithObject: true });

  return await sharp(upright.data, { raw: upright.info })
    .resize({ ...cell, fit: "fill" })
    .png({ compressionLevel: 1 })
    .toBuffer();
};

/**
 * Lays frames out as one JPEG, left to right then top to bottom, each under its time in the clip.
 * The label sits above its frame, never over the interface it shows.
 */
export const composeSheet = async (frames: { at: number; cell: Buffer }[], size: DisplaySize) => {
  const cell = cellOf(size);
  const columns = Math.min(COLUMNS, frames.length);
  const rows = Math.ceil(frames.length / columns);

  const placed = frames.slice(0, SHEET_FRAMES).map(({ at, cell: input }, index) => ({
    at,
    input,
    left: (index % columns) * (cell.width + GAP),
    top: Math.floor(index / columns) * (cell.height + LABEL + GAP),
  }));

  const height = rows * (cell.height + LABEL + GAP) - GAP;
  const width = columns * (cell.width + GAP) - GAP;
  const labels = placed.map(({ at, left, top }) => label(at, left, top)).join("");

  return await sharp({ create: { background: "#000", channels: 3, height, width } })
    .composite([
      ...placed.map(({ input, left, top }) => ({ input, left, top: top + LABEL })),
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${labels}</g></svg>`,
        ),
        left: 0,
        top: 0,
      },
    ])
    .jpeg({ chromaSubsampling: "4:4:4", quality: 82 })
    .toBuffer();
};
