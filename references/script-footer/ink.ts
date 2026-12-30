/** A point on the page, y down. */
export type Point = readonly [x: number, y: number];

export interface InkOptions {
  /** Pen width in the same units as the points. */
  weight: number;
  /** How much thinner sideways strokes get than downstrokes, 0 to 1. */
  contrast?: number;
  /** How ragged the edges are, 0 to 1. */
  roughness?: number;
}

interface InkSample {
  cusp: boolean;
  distance: number;
  left: number;
  normal: Point;
  point: Point;
  right: number;
  /** When the pen gets here, 0 to 1: slow in the turns, fast on the straights. */
  time: number;
}

export interface Ink {
  length: number;
  samples: InkSample[];
  weight: number;
}

const SAMPLE_RATIO = 0.22;
const SMALLEST_STEP = 0.8;
const TAPER_RATIO = 2.4;
const CUSP_CHORD = 0.8;
const TURN_COST = 5;

const between = (from: Point, to: Point) => Math.hypot(to[0] - from[0], to[1] - from[1]);

const blend = (from: Point, to: Point, amount: number) =>
  [from[0] + (to[0] - from[0]) * amount, from[1] + (to[1] - from[1]) * amount] satisfies Point;

const curvePoint = (points: readonly Point[], index: number, amount: number) => {
  const start = points[index] ?? [0, 0];
  const end = points[index + 1] ?? start;
  const before = points[index - 1] ?? start;
  const after = points[index + 2] ?? end;

  const knots = [between(before, start), between(start, end), between(end, after)].map((gap) =>
    Math.max(Math.sqrt(gap), 0.001),
  );

  const [first = 1, middle = 1, last = 1] = knots;

  const tangent = (axis: 0 | 1, side: "end" | "start") => {
    const chord = (end[axis] - start[axis]) / middle;

    if (side === "start") {
      const lead = (start[axis] - before[axis]) / first;

      return before === start
        ? chord * middle
        : ((lead * middle + chord * first) / (first + middle)) * middle;
    }

    const trail = (after[axis] - end[axis]) / last;

    return after === end
      ? chord * middle
      : ((chord * last + trail * middle) / (middle + last)) * middle;
  };

  const square = amount * amount;
  const cube = square * amount;

  const along = (axis: 0 | 1) =>
    (2 * cube - 3 * square + 1) * start[axis] +
    (cube - 2 * square + amount) * tangent(axis, "start") +
    (3 * square - 2 * cube) * end[axis] +
    (cube - square) * tangent(axis, "end");

  return [along(0), along(1)] satisfies Point;
};

const FINENESS = 24;

/** Runs a smooth curve through hand-placed points and spaces samples evenly along it. */
export const smooth = (points: readonly Point[], spacing: number) => {
  const dense = [
    ...points
      .slice(0, -1)
      .flatMap((_, index) =>
        Array.from({ length: FINENESS }, (__, part) => curvePoint(points, index, part / FINENESS)),
      ),
    ...points.slice(-1),
  ];

  const spaced: Point[] = [];
  let travelled = 0;

  for (const [index, point] of dense.entries()) {
    const previous = dense[index - 1] ?? point;
    const reach = travelled + between(previous, point);

    for (let due = spaced.length * spacing; due <= reach; due += spacing) {
      spaced.push(blend(previous, point, (due - travelled) / (reach - travelled || 1)));
    }

    travelled = reach;
  }

  return spaced;
};

const noise = (position: number, seed: number) => {
  const at = (cell: number) => {
    const value = Math.sin(cell * 127.1 + seed * 311.7) * 43_758.5453;

    return (value - Math.floor(value)) * 2 - 1;
  };

  const cell = Math.floor(position);
  const part = position - cell;
  const eased = part * part * (3 - 2 * part);

  return at(cell) * (1 - eased) + at(cell + 1) * eased;
};

/** Turns points into a pen stroke with pressure, taper, ragged edges and a writing rhythm. */
export const createInk = (
  points: readonly Point[],
  { weight, contrast = 0.35, roughness = 0.4 }: InkOptions,
) => {
  const spacing = Math.max(SMALLEST_STEP, weight * SAMPLE_RATIO);
  const line = smooth(points, spacing);
  const length = Math.max(0, (line.length - 1) * spacing);
  let clock = 0;

  const samples = line.map((point, index) => {
    const before = line[index - 1] ?? point;
    const after = line[index + 1] ?? point;
    const span = between(before, after) || 1;
    const heading = [(after[0] - before[0]) / span, (after[1] - before[1]) / span] satisfies Point;
    const chord = index > 0 && index < line.length - 1 ? span / (2 * spacing) : 1;
    const distance = index * spacing;
    const pressure = 1 - contrast * (1 - Math.max(0, heading[1]) ** 0.8);
    const half = (weight / 2) * pressure;

    const grit = (seed: number) =>
      1 +
      roughness *
        (0.3 * noise(distance / (weight * 0.5), seed) +
          0.25 * noise(distance / (weight * 1.9), seed + 7));

    clock += spacing * (1 + TURN_COST * Math.sqrt(Math.max(0, 1 - chord)));

    return {
      cusp: chord < CUSP_CHORD,
      distance,
      left: half * grit(1),
      normal: [-heading[1], heading[0]] satisfies Point,
      point,
      right: half * grit(2),
      time: clock,
    };
  });

  return {
    length,
    samples: samples.map((sample) => ({ ...sample, time: sample.time / (clock || 1) })),
    weight,
  } satisfies Ink;
};

/** The distance the pen has covered at a moment between 0 and 1. */
export const distanceAt = ({ length, samples }: Ink, time: number) => {
  if (time >= 1) {
    return length;
  }

  const index = samples.findIndex((sample) => sample.time >= time);
  const after = samples[index];
  const before = samples[index - 1];

  if (!after || !before) {
    return 0;
  }

  const part = (time - before.time) / (after.time - before.time || 1);

  return before.distance + (after.distance - before.distance) * part;
};

export const pointAt = ({ samples }: Ink, distance: number) => {
  const index = samples.findIndex((sample) => sample.distance >= distance);

  return (samples[index] ?? samples.at(-1))?.point ?? ([0, 0] satisfies Point);
};

const write = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;

const edge = ({ normal, point }: InkSample, offset: number) =>
  write([point[0] + normal[0] * offset, point[1] + normal[1] * offset]);

const arc = (radius: number) => `A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 0`;

/** An SVG path of the wet stretch of a stroke, tapered at both ends. */
export const inkPath = ({ samples, weight }: Ink, from: number, to: number) => {
  const wet = samples
    .filter(({ distance }) => distance >= from && distance <= to)
    .map((sample) => {
      const fromEnd = Math.min(sample.distance - from, to - sample.distance);
      const taper = 0.4 + 0.6 * Math.sqrt(Math.min(1, fromEnd / (weight * TAPER_RATIO)));

      return { ...sample, left: sample.left * taper, right: sample.right * taper };
    });

  const first = wet.at(0);
  const last = wet.at(-1);

  if (!first || !last || wet.length < 2) {
    return "";
  }

  const near = wet.map((sample) => edge(sample, sample.left));
  const far = wet.toReversed().map((sample) => edge(sample, -sample.right));

  const dots = wet
    .filter(({ cusp }) => cusp)
    .map(({ left, point: [x, y] }) => {
      const west = write([x - left, y]);

      return `M ${west} ${arc(left)} ${write([x + left, y])} ${arc(left)} ${west} Z`;
    });

  return [
    `M ${near.join(" L ")} ${arc(last.right)} ${far.join(" L ")} ${arc(first.left)} ${near[0]} Z`,
    ...dots,
  ].join(" ");
};

const PEN_LIFT = 0.05;

/** Several strokes written one after another on a single 0 to 1 clock. */
export const createScript = (strokes: readonly (readonly Point[])[], options: InkOptions) => {
  const inks = strokes.map((points) => createInk(points, options));
  const written = inks.reduce((sum, { length }) => sum + length, 0) || 1;
  const lifts = PEN_LIFT * Math.max(0, inks.length - 1);
  let clock = 0;

  const parts = inks.map((ink) => {
    const start = clock;
    const span = (ink.length / written) * (1 - lifts);
    clock += span + PEN_LIFT;

    return { ink, span, start };
  });

  return {
    pathAt: (time: number, wiped: number) =>
      parts
        .map(({ ink, span, start }) =>
          inkPath(
            ink,
            distanceAt(ink, (wiped - start) / span),
            distanceAt(ink, (time - start) / span),
          ),
        )
        .join(" "),
    penAt: (time: number) => {
      const part = parts.findLast(({ start }) => start <= time) ?? parts.at(0);

      return part ? pointAt(part.ink, distanceAt(part.ink, (time - part.start) / part.span)) : null;
    },
  };
};

export type Script = ReturnType<typeof createScript>;
