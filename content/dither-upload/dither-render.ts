export type Rgb = readonly [number, number, number];

const BAYER_RANKS = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

const BAYER = Float32Array.from(BAYER_RANKS, (rank) => (rank + 0.5) / 64);

const wrap8 = (value: number) => ((value % 8) + 8) % 8;

export const bayer = (x: number, y: number) => BAYER[wrap8(y) * 8 + wrap8(x)] ?? 0.5;

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const expandHex = (body: string) =>
  body.length === 3
    ? body
        .split("")
        .map((digit) => digit + digit)
        .join("")
    : body.padEnd(6, "0");

export const hexToRgb = (hex: string) => {
  const full = expandHex(hex.replace("#", ""));

  const channel = (start: number) => {
    const value = Number.parseInt(full.slice(start, start + 2), 16);

    return Number.isNaN(value) ? 0 : value;
  };

  return [channel(0), channel(2), channel(4)] satisfies Rgb;
};

export const mix = (from: Rgb, to: Rgb, amount: number) =>
  [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ] satisfies Rgb;

export const rgbString = (color: Rgb) =>
  `rgb(${String(Math.round(color[0]))} ${String(Math.round(color[1]))} ${String(Math.round(color[2]))})`;

type StageMode = "full" | "mono" | "palette" | "posterize" | "tone";

interface Stage {
  cell: number;
  mode: StageMode;
}

export const STAGE_ENDS = [0, 0.12, 0.3, 0.5, 0.7, 0.93];

export const LAST_STAGE = STAGE_ENDS.length - 1;

export const stagesFor = (coarsest: number) => {
  const cell = Math.max(4, Math.round(coarsest));

  const stages: Stage[] = [
    { cell, mode: "mono" },
    { cell: Math.max(3, Math.round(cell * 0.6)), mode: "mono" },
    { cell: Math.max(2, Math.round(cell * 0.4)), mode: "tone" },
    { cell: Math.max(2, Math.round(cell * 0.3)), mode: "palette" },
    { cell: 2, mode: "posterize" },
    { cell: 1, mode: "full" },
  ];

  return stages;
};

const luma = (color: Rgb) => (0.299 * color[0] + 0.587 * color[1] + 0.114 * color[2]) / 255;

const distance = (a: Rgb, b: Rgb) =>
  (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11;

interface Analysis {
  high: number;
  low: number;
  palette: Rgb[];
}

const pixelAt = (data: Uint8ClampedArray, index: number) =>
  [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0] satisfies Rgb;

const sampleGrid = (base: ImageData) => {
  const samples: Rgb[] = [];

  for (let gy = 0; gy < 10; gy += 1) {
    for (let gx = 0; gx < 10; gx += 1) {
      const x = Math.floor(((gx + 0.5) / 10) * base.width);
      const y = Math.floor(((gy + 0.5) / 10) * base.height);

      samples.push(pixelAt(base.data, (y * base.width + x) * 4));
    }
  }

  return samples;
};

const farthestFrom = (samples: Rgb[], chosen: Rgb[]) => {
  let [farthest] = samples;
  let farthestDistance = -1;

  for (const sample of samples) {
    const nearest = Math.min(...chosen.map((pick) => distance(sample, pick)));

    if (nearest > farthestDistance) {
      farthestDistance = nearest;
      farthest = sample;
    }
  }

  return farthest;
};

const analyse = (base: ImageData, ink: Rgb, paper: Rgb) => {
  const samples = sampleGrid(base);
  const lumas = samples.map(luma).toSorted((a, b) => a - b);
  const palette: Rgb[] = [ink, paper];

  while (palette.length < 8) {
    const next = farthestFrom(samples, palette);

    if (!next) {
      break;
    }

    palette.push(next);
  }

  const low = lumas[Math.floor(lumas.length * 0.06)] ?? 0;
  const high = lumas[Math.floor(lumas.length * 0.94)] ?? 1;
  const analysis: Analysis = { high: Math.max(high, low + 0.1), low, palette };

  return analysis;
};

const nearestOf = (palette: Rgb[], color: Rgb) => {
  let best = palette[0] ?? color;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of palette) {
    const gap = distance(color, candidate);

    if (gap < bestDistance) {
      bestDistance = gap;
      best = candidate;
    }
  }

  return best;
};

interface ShadeContext {
  analysis: Analysis;
  ink: Rgb;
  paper: Rgb;
}

const shadeTone = (color: Rgb, threshold: number, mode: StageMode, shade: ShadeContext) => {
  const { analysis } = shade;
  const level = clamp01((luma(color) - analysis.low) / (analysis.high - analysis.low));

  if (mode === "mono") {
    return mix(shade.ink, shade.paper, level > threshold ? 1 : 0);
  }

  return mix(shade.ink, shade.paper, Math.min(3, Math.floor(level * 3 + threshold)) / 3);
};

const shadeCell = (color: Rgb, threshold: number, mode: StageMode, shade: ShadeContext) => {
  if (mode === "mono" || mode === "tone") {
    return shadeTone(color, threshold, mode, shade);
  }

  if (mode === "palette") {
    const offset = (threshold - 0.5) * 64;

    return nearestOf(shade.analysis.palette, [
      color[0] + offset,
      color[1] + offset,
      color[2] + offset,
    ]);
  }

  const quantise = (channel: number) =>
    (Math.min(4, Math.floor((channel / 255) * 4 + threshold)) / 4) * 255;

  return [quantise(color[0]), quantise(color[1]), quantise(color[2])] satisfies Rgb;
};

interface CellBox {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const averageCell = (base: ImageData, box: CellBox) => {
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;

  for (let y = box.y0; y < box.y1; y += 1) {
    for (let x = box.x0; x < box.x1; x += 1) {
      const [r, g, b] = pixelAt(base.data, (y * base.width + x) * 4);

      red += r;
      green += g;
      blue += b;
      count += 1;
    }
  }

  return [red / count, green / count, blue / count] satisfies Rgb;
};

const fillCell = (out: ImageData, box: CellBox, color: Rgb) => {
  for (let y = box.y0; y < box.y1; y += 1) {
    for (let x = box.x0; x < box.x1; x += 1) {
      const index = (y * out.width + x) * 4;

      out.data.set([color[0], color[1], color[2], 255], index);
    }
  }
};

const buildStage = (base: ImageData, stage: Stage, shade: ShadeContext) => {
  const { height, width } = base;
  const out = new ImageData(width, height);
  const { cell, mode } = stage;

  for (let cy = 0; cy * cell < height; cy += 1) {
    for (let cx = 0; cx * cell < width; cx += 1) {
      const box = {
        x0: cx * cell,
        x1: Math.min(width, cx * cell + cell),
        y0: cy * cell,
        y1: Math.min(height, cy * cell + cell),
      };

      fillCell(out, box, shadeCell(averageCell(base, box), bayer(cx, cy), mode, shade));
    }
  }

  return out;
};

const coverCanvas = (image: HTMLImageElement, width: number, height: number) => {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (context) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;

    context.imageSmoothingQuality = "high";
    context.drawImage(
      image,
      (width - drawWidth) / 2,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );
  }

  return canvas;
};

interface BuildOptions {
  coarsest: number;
  density: number;
  height: number;
  ink: Rgb;
  paper: Rgb;
  width: number;
}

export const buildStagesInSteps = (
  image: HTMLImageElement,
  options: BuildOptions,
  onDone: (stages: HTMLCanvasElement[]) => void,
) => {
  const { coarsest, density, height, ink, paper, width } = options;

  const base = coverCanvas(image, width, height)
    .getContext("2d", { willReadFrequently: true })
    ?.getImageData(0, 0, width, height);

  const plan = stagesFor(coarsest);
  const stages: HTMLCanvasElement[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  if (!base) {
    return () => null;
  }

  const shade: ShadeContext = { analysis: analyse(base, ink, paper), ink, paper };

  const step = () => {
    const stage = plan[stages.length];

    if (!stage) {
      onDone(stages);

      return;
    }

    if (stage.mode === "full") {
      stages.push(coverCanvas(image, Math.round(width * density), Math.round(height * density)));
    } else {
      const canvas = document.createElement("canvas");

      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.putImageData(buildStage(base, stage, shade), 0, 0);
      stages.push(canvas);
    }

    timer = setTimeout(step, 0);
  };

  timer = setTimeout(step, 0);

  return () => {
    clearTimeout(timer);

    return null;
  };
};

interface CellRange {
  cell: number;
  cols: readonly [number, number];
  rows: readonly [number, number];
}

export const addDitherCells = (
  context: CanvasRenderingContext2D,
  range: CellRange,
  coverage: (x: number, y: number) => number,
) => {
  const { cell, cols, rows } = range;
  const [firstCol, endCol] = cols;
  const [firstRow, endRow] = rows;

  for (let cy = firstRow; cy < endRow; cy += 1) {
    for (let cx = firstCol; cx < endCol; cx += 1) {
      if (coverage(cx * cell + cell / 2, cy * cell + cell / 2) > bayer(cx, cy)) {
        context.rect(cx * cell, cy * cell, cell, cell);
      }
    }
  }
};
