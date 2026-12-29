import { curveEdges, lightDirection } from "./curve";
import type { Curve, Point } from "./curve";

export type DitherPattern = "ordered" | "static" | "stipple";

export interface DitherLook {
  /** How much light reaches the side facing away, 0 to 1. */
  fill: number;
  /** Falloff exponent; higher keeps the shadow side sparse. */
  contrast: number;
  /** Size of one dot in CSS pixels. */
  grain: number;
  ink: string;
  paper: string;
  pattern: DitherPattern;
}

export interface MarkScene extends DitherLook {
  curve: Curve;
  light: Point;
  /** Opacity of the hairline drawn round the sphere. */
  outline: number;
}

const TILE = 128;
const CELLS = TILE * TILE;
const PEAK = 0.88;
const INK_GAIN = 0.62;
const INK_TERMINATOR = 0.2;

const tiles = new Map<DitherPattern, Float32Array>();

const seededRandom = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;

    return state / 4_294_967_296;
  };
};

const blurAxis = (source: Float32Array, step: "column" | "row") => {
  const target = new Float32Array(CELLS);
  const kernel = [0.06, 0.24, 0.4, 0.24, 0.06];

  for (let index = 0; index < CELLS; index += 1) {
    const x = index % TILE;
    const y = Math.floor(index / TILE);
    let sum = 0;

    for (const [tap, weight] of kernel.entries()) {
      const offset = tap - 2 + TILE;

      const at =
        step === "row" ? y * TILE + ((x + offset) % TILE) : ((y + offset) % TILE) * TILE + x;

      sum += (source[at] ?? 0) * weight;
    }

    target[index] = sum;
  }

  return target;
};

const blur = (source: Float32Array) => blurAxis(blurAxis(source, "row"), "column");

const equalize = (source: Float32Array) => {
  const order = Uint32Array.from(source.keys()).toSorted(
    (a, b) => (source[a] ?? 0) - (source[b] ?? 0),
  );

  const target = new Float32Array(CELLS);

  for (const [rank, index] of order.entries()) {
    target[index] = (rank + 0.5) / CELLS;
  }

  return target;
};

const whiteNoise = (seed: number) => {
  const random = seededRandom(seed);

  return Float32Array.from({ length: CELLS }, random);
};

const blueNoise = () => {
  let field = whiteNoise(7);

  for (let pass = 0; pass < 7; pass += 1) {
    const low = blur(field);

    field = equalize(field.map((value, index) => value - (low[index] ?? 0)));
  }

  return field;
};

const clumpedNoise = () => {
  const fine = whiteNoise(19);
  const coarse = equalize(blur(whiteNoise(41)));

  return equalize(fine.map((value, index) => value * 0.55 + (coarse[index] ?? 0) * 0.45));
};

const bayer = () =>
  Float32Array.from({ length: CELLS }, (_, index) => {
    const x = index % TILE;
    const y = Math.floor(index / TILE);
    let rank = 0;

    for (let level = 0; level < 3; level += 1) {
      const px = Math.floor(x / 2 ** level) % 2;
      const py = Math.floor(y / 2 ** level) % 2;

      rank = rank * 4 + (px === py ? 0 : 2) + (py === 0 ? 0 : 1);
    }

    return (rank + 0.5) / 64;
  });

const makeTile = (pattern: DitherPattern) => {
  if (pattern === "ordered") {
    return bayer();
  }

  return pattern === "static" ? clumpedNoise() : blueNoise();
};

const thresholds = (pattern: DitherPattern) => {
  const cached = tiles.get(pattern);

  if (cached) {
    return cached;
  }

  const tile = makeTile(pattern);

  tiles.set(pattern, tile);

  return tile;
};

const gates = new Map<string, Float32Array>();

const gateTile = ({ contrast, pattern }: DitherLook) => {
  const key = `${pattern}:${String(contrast)}`;
  const cached = gates.get(key);

  if (cached) {
    return cached;
  }

  const tile = thresholds(pattern).map((value) =>
    value < PEAK ? (value / PEAK) ** (1 / contrast) : 9,
  );

  gates.clear();
  gates.set(key, tile);

  return tile;
};

const LIT = new Uint32Array(new Uint8Array([0, 0, 0, 255]).buffer)[0] ?? 0;

const heightMap = (cells: number) =>
  Float32Array.from({ length: cells * cells }, (_, index) => {
    const x = (((index % cells) + 0.5) / cells) * 2 - 1;
    const y = ((Math.floor(index / cells) + 0.5) / cells) * 2 - 1;

    return Math.sqrt(Math.max(0, 1 - x * x - y * y));
  });

/** One canvas and the smaller bitmap its dots are computed on. */
export interface MarkSurface {
  bitmap: HTMLCanvasElement;
  canvas: HTMLCanvasElement;
  dots: CanvasRenderingContext2D;
  /** Sphere height under every dot, kept until the grid changes size. */
  heights: Float32Array;
  image: ImageData;
  stage: CanvasRenderingContext2D;
}

export const createSurface = (canvas: HTMLCanvasElement) => {
  const bitmap = document.createElement("canvas");
  const dots = bitmap.getContext("2d", { willReadFrequently: true });
  const stage = canvas.getContext("2d");

  return dots && stage
    ? {
        bitmap,
        canvas,
        dots,
        heights: heightMap(1),
        image: new ImageData(1, 1),
        stage,
      }
    : null;
};

const shade = ({ heights, image }: MarkSurface, scene: MarkScene) => {
  const cells = image.width;
  const data = new Uint32Array(image.data.buffer);
  const tile = gateTile(scene);
  const edges = curveEdges(scene.curve, cells);
  const light = lightDirection(scene.light);
  const lift = 1 / (1 + scene.fill);

  data.fill(0);
  const rim = 1 + 2 / cells;
  let lit = 0;
  let total = 0;

  for (let row = 0; row < cells; row += 1) {
    const y = ((row + 0.5) / cells) * 2 - 1;
    const half = Math.sqrt(Math.max(0, rim * rim - y * y));
    const first = Math.max(0, Math.floor(((1 - half) / 2) * cells));
    const last = Math.min(cells - 1, Math.ceil(((1 + half) / 2) * cells));
    const edge = edges[row] ?? 0;
    const tileRow = (row % TILE) * TILE;

    for (let column = first; column <= last; column += 1) {
      const x = ((column + 0.5) / cells) * 2 - 1;
      const at = row * cells + column;
      const facing = x * light.x + y * light.y + (heights[at] ?? 0) * light.z;
      const level = x < edge ? (facing - INK_TERMINATOR) * INK_GAIN : (facing + scene.fill) * lift;

      if (level > (tile[tileRow + (column % TILE)] ?? 0)) {
        data[at] = LIT;
        lit += 1;
      }
    }

    total += last - first + 1;
  }

  return total > 0 ? lit / total : 0;
};

/** Draws the mark with every dot on whole device pixels and returns how much of it is lit. */
export const paintMark = (surface: MarkSurface, size: number, dpr: number, scene: MarkScene) => {
  const { bitmap, canvas, dots, stage } = surface;
  const pixels = Math.max(1, Math.round(size * dpr));
  const fineness = Math.min(1, 0.45 + size / 300);
  const cell = Math.max(1, Math.round(scene.grain * dpr * fineness));
  const cells = Math.ceil(pixels / cell);

  if (canvas.width !== pixels) {
    canvas.width = pixels;
    canvas.height = pixels;
  }

  if (surface.image.width !== cells) {
    bitmap.width = cells;
    bitmap.height = cells;
    surface.image = dots.createImageData(cells, cells);
    surface.heights = heightMap(cells);
  }

  const coverage = shade(surface, scene);

  dots.putImageData(surface.image, 0, 0);
  dots.globalCompositeOperation = "source-in";
  dots.fillStyle = scene.paper;
  dots.fillRect(0, 0, cells, cells);

  const radius = pixels / 2;

  stage.setTransform(1, 0, 0, 1, 0, 0);
  stage.clearRect(0, 0, pixels, pixels);
  stage.save();
  stage.beginPath();
  stage.arc(radius, radius, radius, 0, Math.PI * 2);
  stage.clip();
  stage.fillStyle = scene.ink;
  stage.fillRect(0, 0, pixels, pixels);
  stage.imageSmoothingEnabled = false;
  stage.drawImage(bitmap, 0, 0, cells * cell, cells * cell);
  stage.restore();

  if (scene.outline > 0) {
    stage.beginPath();
    stage.arc(radius, radius, radius - dpr / 2, 0, Math.PI * 2);
    stage.globalAlpha = scene.outline;
    stage.lineWidth = dpr;
    stage.strokeStyle = scene.paper;
    stage.stroke();
    stage.globalAlpha = 1;
  }

  return coverage;
};
