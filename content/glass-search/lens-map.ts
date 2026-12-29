export type LensSlice =
  | "bottom"
  | "bottomLeft"
  | "bottomRight"
  | "capLeft"
  | "capRight"
  | "left"
  | "right"
  | "span"
  | "top"
  | "topLeft"
  | "topRight";

export type LensMap = Record<LensSlice, string>;

const RESOLUTION = 64;

const falloff = (depth: number, bezel: number) =>
  Math.max(1 - Math.max(depth, 0) / bezel, 0) ** 2.2;

type Bend = (x: number, y: number) => readonly [number, number, number];

const paint = (width: number, height: number, bezel: number, bend: Bend) => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  canvas.width = width;
  canvas.height = height;

  if (!context) {
    return "";
  }

  const image = context.createImageData(width, height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [towardX, towardY, depth] = bend(x + 0.5, y + 0.5);
      const amount = falloff(depth, bezel);
      const offset = (y * width + x) * 4;

      image.data[offset] = Math.round(127.5 + 127.5 * towardX * amount);
      image.data[offset + 1] = Math.round(127.5 + 127.5 * towardY * amount);
      image.data[offset + 2] = 128;
      image.data[offset + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);

  return canvas.toDataURL();
};

const around = (centerX: number, centerY: number) => {
  const bend: Bend = (x, y) => {
    const distance = Math.hypot(centerX - x, centerY - y) || 1;

    return [(centerX - x) / distance, (centerY - y) / distance, RESOLUTION - distance];
  };

  return bend;
};

/**
 * Draws the rim of a rounded glass slab as displacement slices, so a filter can stretch them to any
 * size without redrawing. `bezel` is the width of the curved rim as a share of the corner radius.
 */
export const drawLensMap = (bezel: number) => {
  const size = RESOLUTION;
  const depth = Math.max(bezel, 0.05) * size;

  return {
    bottom: paint(1, size, depth, (_, y) => [0, -1, size - y]),
    bottomLeft: paint(size, size, depth, around(size, 0)),
    bottomRight: paint(size, size, depth, around(0, 0)),
    capLeft: paint(size, size * 2, depth, around(size, size)),
    capRight: paint(size, size * 2, depth, around(0, size)),
    left: paint(size, 1, depth, (x) => [1, 0, x]),
    right: paint(size, 1, depth, (x) => [-1, 0, size - x]),
    span: paint(1, size * 2, depth, (_, y) => (y < size ? [0, 1, y] : [0, -1, size * 2 - y])),
    top: paint(1, size, depth, (_, y) => [0, 1, y]),
    topLeft: paint(size, size, depth, around(size, size)),
    topRight: paint(size, size, depth, around(0, size)),
  } satisfies LensMap;
};
