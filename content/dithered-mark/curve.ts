export interface Point {
  x: number;
  y: number;
}

export type Curve = readonly [Point, Point];

export const DEFAULT_CURVE: Curve = [
  { x: 75, y: 25 },
  { x: 25, y: 75 },
];

export const DEFAULT_LIGHT: Point = { x: 1, y: 0 };

const SAMPLES = 160;
const LIGHT_REACH = 1.28;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const cubic = (from: number, a: number, b: number, to: number, t: number) => {
  const u = 1 - t;

  return u * u * u * from + 3 * u * u * t * a + 3 * u * t * t * b + t * t * t * to;
};

/** Reads the curve's x at `rows` evenly spaced heights, in units of the sphere's radius. */
export const curveEdges = ([a, b]: Curve, rows: number) => {
  const edges = new Float32Array(rows);
  let previousX = 50;
  let previousY = 0;
  let row = 0;

  for (let sample = 1; sample <= SAMPLES; sample += 1) {
    const t = sample / SAMPLES;
    const x = cubic(50, a.x, b.x, 50, t);
    const y = cubic(0, a.y, b.y, 100, t);

    while (row < rows && ((row + 0.5) / rows) * 100 <= y) {
      const span = y - previousY;
      const mix = span > 0 ? (((row + 0.5) / rows) * 100 - previousY) / span : 0;

      edges[row] = (previousX + (x - previousX) * mix) / 50 - 1;
      row += 1;
    }

    previousX = x;
    previousY = y;
  }

  return edges;
};

export const curveXAt = (curve: Curve, height: number) =>
  ((curveEdges(curve, 100)[clamp(Math.round(height), 0, 99)] ?? 0) + 1) * 50;

/** Keeps the light within reach: over the sphere's face, or a little way behind its rim. */
export const clampLight = ({ x, y }: Point) => {
  const radius = Math.hypot(x, y);
  const scale = radius > LIGHT_REACH ? LIGHT_REACH / radius : 1;

  return { x: x * scale, y: y * scale };
};

/** Lifts a point on the disc to a unit direction; past the rim it swings round the back. */
export const lightDirection = (point: Point) => {
  const { x, y } = clampLight(point);
  const radius = Math.hypot(x, y);

  if (radius <= 1) {
    return { x, y, z: Math.sqrt(1 - radius * radius) };
  }

  const tilt = Math.PI / 2 + ((radius - 1) / (LIGHT_REACH - 1)) * 0.6;
  const flat = Math.sin(tilt) / radius;

  return { x: x * flat, y: y * flat, z: Math.cos(tilt) };
};

const degrees = (radians: number) => Math.round((radians * 180) / Math.PI);

export const describeLight = (point: Point) => {
  const { x, y, z } = lightDirection(point);
  const azimuth = (degrees(Math.atan2(-y, x)) + 360) % 360;
  const elevation = degrees(Math.asin(clamp(z, -1, 1)));

  return `Az ${String(azimuth).padStart(3, "0")}° El ${String(elevation).padStart(2, "0")}°`;
};
