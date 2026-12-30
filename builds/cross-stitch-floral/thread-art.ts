import type { Point } from "./pattern";

export type Leg = 0 | 1;

export interface LegStyle {
  strands: number;
  /** Width of one leg as a fraction of a cell. */
  thickness: number;
}

const CLOTH_SHADOW = "118 84 44";
const HOLE_INSET = 0.07;
const SAMPLES = 9;
export const VARIANTS = 4;

const channels = (hex: string) => {
  const full = hex.length === 4 ? hex.replaceAll(/[\da-f]/giu, "$&$&") : hex;
  const value = Number.parseInt(full.slice(1), 16);

  return [Math.floor(value / 65_536) % 256, Math.floor(value / 256) % 256, value % 256];
};

/** Mixes a hex colour toward white (positive) or a warm black (negative). */
export const tone = (hex: string, amount: number, alpha = 1) => {
  const target = amount > 0 ? [255, 250, 242] : [26, 14, 12];
  const weight = Math.abs(amount);

  const mixed = channels(hex).map((value, index) =>
    Math.round(value + ((target[index] ?? value) - value) * weight),
  );

  return `rgb(${mixed.join(" ")} / ${alpha})`;
};

export const isDark = (hex: string) => {
  const [red = 0, green = 0, blue = 0] = channels(hex);

  return red * 0.299 + green * 0.587 + blue * 0.114 < 120;
};

const jitter = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 11.7) * 43_758.545;

  return value - Math.floor(value) - 0.5;
};

const LEG_ENDS: Record<Leg, readonly [from: Point, to: Point]> = {
  0: [
    { x: HOLE_INSET, y: 1 - HOLE_INSET },
    { x: 1 - HOLE_INSET, y: HOLE_INSET },
  ],
  1: [
    { x: 1 - HOLE_INSET, y: 1 - HOLE_INSET },
    { x: HOLE_INSET, y: HOLE_INSET },
  ],
};

export const legEnds = (leg: Leg) => LEG_ENDS[leg];

interface LegGeometry extends LegStyle {
  cell: number;
  leg: Leg;
  variant: number;
}

const legPoint = (geometry: LegGeometry, offset: number, along: number) => {
  const [from, to] = legEnds(geometry.leg);
  const seed = geometry.variant * 7 + geometry.leg * 3;
  const belly = Math.sin(Math.PI * along);
  const spread = offset * (0.42 + 0.58 * belly) + jitter(seed) * 0.05 * belly;
  const side = geometry.leg === 0 ? 1 : -1;

  return {
    x: (from.x + (to.x - from.x) * along + spread * Math.SQRT1_2) * geometry.cell,
    y: (from.y + (to.y - from.y) * along + spread * Math.SQRT1_2 * side) * geometry.cell,
  };
};

const trace = (
  context: CanvasRenderingContext2D,
  geometry: LegGeometry,
  offset: number,
  range: [start: number, end: number],
) => {
  context.beginPath();

  for (let index = 0; index <= SAMPLES; index += 1) {
    const along = range[0] + (range[1] - range[0]) * (index / SAMPLES);
    const point = legPoint(geometry, offset, along);

    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  }

  context.stroke();
};

const strandOffsets = ({ strands, thickness }: LegStyle) =>
  Array.from({ length: strands }, (_, index) =>
    strands === 1 ? 0 : (index / (strands - 1) - 0.5) * thickness * (1 - 1 / strands),
  );

/** One leg of floss, drawn from the hole it came up through. The origin is the cell's top left. */
export const drawLeg = (
  context: CanvasRenderingContext2D,
  geometry: LegGeometry & { color: string; grow: number },
) => {
  const { cell, color, grow, strands, thickness } = geometry;
  const range: [number, number] = [0, grow];
  const strandWidth = (thickness / strands) * cell;
  const offsets = strandOffsets(geometry);

  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = tone(color, -0.62, 0.42);
  context.lineWidth = strandWidth + cell * 0.09;

  for (const offset of offsets) {
    trace(context, geometry, offset + 0.02, range);
  }

  for (const [index, offset] of offsets.entries()) {
    const lit = strands === 1 ? 0.5 : 1 - index / (strands - 1);
    context.strokeStyle = tone(color, (lit - 0.55) * 0.26);
    context.lineWidth = strandWidth * 1.12;
    trace(context, geometry, offset, range);
  }

  if (grow > 0.75) {
    for (const [index, offset] of offsets.entries()) {
      context.strokeStyle = tone(color, 0.55, index === 0 ? 0.42 : 0.24);
      context.lineWidth = Math.max(0.5, strandWidth * 0.3);
      trace(context, geometry, offset - (thickness / strands) * 0.18, [0.24, 0.76]);
    }
  }
};

/** The glint alone, laid over a finished leg with an alpha that depends on where the light is. */
export const drawGlint = (context: CanvasRenderingContext2D, geometry: LegGeometry) => {
  const { cell, strands, thickness } = geometry;
  const strandWidth = (thickness / strands) * cell;
  context.lineCap = "round";

  for (const offset of strandOffsets(geometry)) {
    context.strokeStyle = "rgb(255 252 244 / 0.42)";
    context.lineWidth = strandWidth * 0.8;
    trace(context, geometry, offset, [0.16, 0.84]);
    context.strokeStyle = "rgb(255 252 244 / 0.9)";
    context.lineWidth = Math.max(0.6, strandWidth * 0.36);
    trace(context, geometry, offset - (thickness / strands) * 0.1, [0.3, 0.7]);
  }
};

interface ClothOptions {
  cell: number;
  color: string;
  grid: boolean;
  height: number;
  origin: Point;
  width: number;
}

const ruleLines = (
  context: CanvasRenderingContext2D,
  { cell, height, origin, width }: ClothOptions,
  every: number,
) => {
  const step = cell * every;
  context.beginPath();

  for (let x = origin.x % step; x <= width; x += step) {
    context.moveTo(x, 0);
    context.lineTo(x, height);
  }

  for (let y = origin.y % step; y <= height; y += step) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }

  context.stroke();
};

/** Aida: blocks of woven threads with a hole at every corner. */
export const drawCloth = (context: CanvasRenderingContext2D, options: ClothOptions) => {
  const { cell, color, grid, height, origin, width } = options;
  const dark = isDark(color);

  const ink = (amount: number, alpha: number) =>
    dark ? tone(color, amount, alpha) : `rgb(${CLOTH_SHADOW} / ${amount * alpha})`;

  context.fillStyle = color;
  context.fillRect(0, 0, width, height);

  for (let y = (origin.y % cell) - cell; y < height; y += cell) {
    for (let x = (origin.x % cell) - cell; x < width; x += cell) {
      const checker = (Math.round((x - origin.x) / cell) + Math.round((y - origin.y) / cell)) % 2;
      context.fillStyle = tone(color, 0.5, dark ? 0.05 : 0.34);

      for (const lane of [0.22, 0.5, 0.78]) {
        if (checker === 0) {
          context.fillRect(x + cell * 0.12, y + cell * (lane - 0.06), cell * 0.76, cell * 0.12);
        } else {
          context.fillRect(x + cell * (lane - 0.06), y + cell * 0.12, cell * 0.12, cell * 0.76);
        }
      }
    }
  }

  context.lineWidth = Math.max(0.6, cell * 0.085);
  context.strokeStyle = ink(0.3, 0.75);
  ruleLines(context, options, 1);

  if (grid) {
    context.lineWidth = Math.max(0.7, cell * 0.1);
    context.strokeStyle = ink(0.62, 0.48);
    ruleLines(context, options, 10);
  }

  context.fillStyle = ink(0.9, 0.62);

  for (let y = origin.y % cell; y <= height; y += cell) {
    for (let x = origin.x % cell; x <= width; x += cell) {
      context.beginPath();
      context.arc(x, y, cell * 0.095, 0, Math.PI * 2);
      context.fill();
    }
  }
};

interface NeedleOptions {
  angle: number;
  length: number;
  /** 0 in the cloth, 1 lifted clear of it. */
  lift: number;
  /** Runs the middle of the shaft under the cloth. */
  parked: boolean;
  tip: Point;
}

const EYE_AT = 0.9;

export const needleEye = ({
  angle,
  length,
  tip,
}: Pick<NeedleOptions, "angle" | "length" | "tip">) => ({
  x: tip.x + Math.cos(angle) * length * EYE_AT,
  y: tip.y + Math.sin(angle) * length * EYE_AT,
});

const needleOutline = (context: CanvasRenderingContext2D, length: number, width: number) => {
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(length * 0.3, -width * 0.42, length * 0.8, -width * 0.5);
  context.quadraticCurveTo(length * 0.98, -width * 0.62, length, 0);
  context.quadraticCurveTo(length * 0.98, width * 0.62, length * 0.8, width * 0.5);
  context.quadraticCurveTo(length * 0.3, width * 0.42, 0, 0);
  context.closePath();
};

export const drawNeedle = (
  context: CanvasRenderingContext2D,
  { angle, length, lift, parked, tip }: NeedleOptions,
) => {
  const width = length * 0.085;

  const clipToCloth = () => {
    if (!parked) {
      return;
    }

    context.beginPath();
    context.rect(-length * 0.1, -length, length * 0.38, length * 2);
    context.rect(length * 0.56, -length, length * 0.6, length * 2);
    context.clip();
  };

  context.save();
  context.translate(tip.x + 1.5 + lift * 5, tip.y + 2.5 + lift * 8);
  context.rotate(angle);
  clipToCloth();
  needleOutline(context, length, width);
  context.fillStyle = `rgb(40 24 14 / ${0.34 - lift * 0.14})`;
  context.filter = `blur(${(0.8 + lift * 1.6).toFixed(1)}px)`;
  context.fill();
  context.restore();

  context.save();
  context.translate(tip.x, tip.y);
  context.rotate(angle);
  clipToCloth();
  needleOutline(context, length, width);
  const steel = context.createLinearGradient(0, -width * 0.6, 0, width * 0.6);
  steel.addColorStop(0, "#6e7276");
  steel.addColorStop(0.28, "#d9dcdf");
  steel.addColorStop(0.45, "#ffffff");
  steel.addColorStop(0.68, "#a4a9ae");
  steel.addColorStop(1, "#4d5155");
  context.fillStyle = steel;
  context.fill();
  context.strokeStyle = "rgb(38 40 44 / 0.55)";
  context.lineWidth = 0.6;
  context.stroke();
  context.beginPath();
  context.ellipse(length * EYE_AT, 0, length * 0.055, width * 0.2, 0, 0, Math.PI * 2);
  context.fillStyle = "rgb(38 30 26 / 0.85)";
  context.fill();
  context.restore();
};

const curveThrough = (context: CanvasRenderingContext2D, points: readonly Point[]) => {
  const [first, ...rest] = points;

  if (!first) {
    return;
  }

  context.beginPath();
  context.moveTo(first.x, first.y);

  for (const [index, point] of rest.entries()) {
    const next = rest[index + 1];

    if (next) {
      context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
    } else {
      context.lineTo(point.x, point.y);
    }
  }
};

export const drawThread = (
  context: CanvasRenderingContext2D,
  points: readonly Point[],
  { color, width }: { color: string; width: number },
) => {
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.translate(1.5, 3);
  context.strokeStyle = "rgb(40 24 14 / 0.2)";
  context.lineWidth = width * 1.2;
  curveThrough(context, points);
  context.stroke();
  context.translate(-1.5, -3);
  context.strokeStyle = tone(color, -0.4);
  context.lineWidth = width * 1.3;
  curveThrough(context, points);
  context.stroke();
  context.strokeStyle = color;
  context.lineWidth = width;
  curveThrough(context, points);
  context.stroke();
  context.strokeStyle = tone(color, 0.55, 0.6);
  context.lineWidth = width * 0.3;
  curveThrough(context, points);
  context.stroke();
  context.restore();
};
