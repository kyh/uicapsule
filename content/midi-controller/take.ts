export const LANES = ["x", "y", "cutoff", "attack", "decay", "sustain", "release"] as const;

export type LaneId = (typeof LANES)[number];

export type LaneValues = Record<LaneId, number>;

export interface LanePoint {
  /** Seconds from the start of the take. */
  at: number;
  /** 0 to 1. */
  value: number;
}

export interface PadHit {
  end: number;
  pad: number;
  start: number;
  /** 0 to 1. */
  velocity: number;
}

export interface Take {
  duration: number;
  hits: readonly PadHit[];
  lanes: Readonly<Record<LaneId, readonly LanePoint[]>>;
}

export const REST: LaneValues = {
  attack: 0.89,
  cutoff: 1 / 3,
  decay: 0.57,
  release: 0.44,
  sustain: 0.25,
  x: 0.5,
  y: 0.5,
};

export const mapLanes = <Value>(make: (lane: LaneId) => Value) => ({
  attack: make("attack"),
  cutoff: make("cutoff"),
  decay: make("decay"),
  release: make("release"),
  sustain: make("sustain"),
  x: make("x"),
  y: make("y"),
});

export const sampleLane = (points: readonly LanePoint[], at: number) => {
  const index = points.findLastIndex((point) => point.at <= at);
  const from = points[index] ?? points[0];
  const to = points[index + 1];

  if (!from || !to || index === -1) {
    return from?.value;
  }

  const share = (at - from.at) / Math.max(0.0001, to.at - from.at);

  return from.value + (to.value - from.value) * share;
};

/** Replaces whatever the lane held between two moments with one new point. */
export const overwrite = (points: readonly LanePoint[], since: number, point: LanePoint) => [
  ...points.filter((old) => old.at < since),
  point,
  ...points.filter((old) => old.at > point.at),
];

const STEPS = 14;

const glide = (...keys: readonly (readonly [at: number, value: number])[]) =>
  keys.flatMap(([at, value], index) => {
    const next = keys[index + 1];

    if (!next || next[1] === value) {
      return [{ at, value }];
    }

    return Array.from({ length: STEPS }, (_, step) => {
      const share = step / STEPS;

      return {
        at: at + (next[0] - at) * share,
        value: value + (next[1] - value) * share * share * (3 - 2 * share),
      };
    });
  });

const DEMO_SECONDS = 8;
const ORBIT_POINTS = 200;

const orbit = (turns: number, reach: number) =>
  Array.from({ length: ORBIT_POINTS + 1 }, (_, index) => {
    const share = index / ORBIT_POINTS;
    const swell = Math.sin(Math.PI * share) ** 0.7;

    return {
      at: 0.4 + share * (DEMO_SECONDS - 0.8),
      value: 0.5 + Math.sin(share * turns * 2 * Math.PI) * swell * reach,
    };
  });

const hit = (pad: number, start: number, length: number, velocity: number) => ({
  end: start + length,
  pad,
  start,
  velocity,
});

/** The take the hardware ships with. It starts and ends on the resting pose, so it loops. */
export const DEMO_TAKE: Take = {
  duration: DEMO_SECONDS,
  hits: [
    hit(0, 0, 0.9, 1),
    hit(1, 1, 0.2, 0.6),
    hit(3, 1.5, 0.2, 0.45),
    hit(0, 2, 0.4, 1),
    hit(2, 2.5, 0.2, 0.8),
    hit(1, 2.75, 0.15, 0.4),
    hit(1, 3, 0.35, 0.9),
    hit(3, 3.5, 0.45, 0.7),
    hit(0, 4, 0.3, 1),
    hit(2, 4, 0.7, 0.75),
    hit(1, 4.75, 0.15, 0.5),
    hit(3, 5, 0.35, 1),
    hit(0, 5.5, 0.2, 0.6),
    hit(1, 5.75, 0.15, 0.7),
    hit(2, 6, 0.35, 0.9),
    hit(3, 6.5, 0.2, 0.5),
    hit(1, 7, 0.4, 0.8),
  ],
  lanes: {
    attack: glide([0, REST.attack], [0.9, REST.attack], [2, 0.12], [6.2, 0.12], [7.5, REST.attack]),
    cutoff: glide(
      [0, REST.cutoff],
      [1.1, REST.cutoff],
      [3, 0.95],
      [4.3, 0.45],
      [5.6, 1],
      [7.5, REST.cutoff],
    ),
    decay: glide([0, REST.decay], [1.5, REST.decay], [2.7, 0.88], [4.6, 0.28], [7, REST.decay]),
    release: glide(
      [0, REST.release],
      [2.5, REST.release],
      [3.6, 0.92],
      [5.4, 0.2],
      [7.8, REST.release],
    ),
    sustain: glide(
      [0, REST.sustain],
      [0.6, REST.sustain],
      [1.9, 0.8],
      [4.8, 0.52],
      [6.1, 0.95],
      [7.4, REST.sustain],
    ),
    x: orbit(2, 0.46),
    y: orbit(3, 0.44),
  },
};
