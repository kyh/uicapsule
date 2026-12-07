import type { LoaderPaint, LoaderRenderer, Sampler } from "../loader-core";
import { pickSampler } from "../loader-core";
import { clamp, frac, hash, spring, stepTimeline } from "../loader-math";

const STRIDE = 6;
const QUARTER = Math.PI / 2;

type Vec = readonly [number, number, number];

type Quat = readonly [number, number, number, number];

const IDENTITY: Quat = [0, 0, 0, 1];

const axisAngle = (axis: number, angle: number) => {
  const s = Math.sin(angle / 2);
  const q: Quat = [axis === 0 ? s : 0, axis === 1 ? s : 0, axis === 2 ? s : 0, Math.cos(angle / 2)];

  return q;
};

const multiply = (a: Quat, b: Quat) => {
  const q: Quat = [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];

  return q;
};

const rotate = (q: Quat, v: Vec) => {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);

  const out: Vec = [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx),
  ];

  return out;
};

const roundVec = (v: Vec) => {
  const out: Vec = [Math.round(v[0]), Math.round(v[1]), Math.round(v[2])];

  return out;
};

interface Move {
  axis: number;
  layer: number;
  dir: number;
}

interface Cubie {
  home: Vec;
  faces: readonly Vec[];
}

const buildCubies = () => {
  const cubies: Cubie[] = [];

  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        const faces: Vec[] = [];

        if (x !== 0) {
          faces.push([x, 0, 0]);
        }

        if (y !== 0) {
          faces.push([0, y, 0]);
        }

        if (z !== 0) {
          faces.push([0, 0, z]);
        }

        cubies.push({ faces, home: [x, y, z] });
      }
    }
  }

  return cubies;
};

const CUBIES = buildCubies();

const randomMove = (seed: number, index: number) => {
  const move: Move = {
    axis: Math.floor(hash(seed, index, 1) * 3),
    dir: hash(seed, index, 2) < 0.5 ? -1 : 1,
    layer: Math.floor(hash(seed, index, 3) * 3) - 1,
  };

  return move;
};

const scrambleThenSolve = (seed: number, count: number) => {
  const scramble = Array.from({ length: count }, (_, i) => randomMove(seed, i));
  const solve = scramble.toReversed().map((move) => ({ ...move, dir: -move.dir }));

  return [...scramble, ...solve];
};

interface CubieState {
  pos: Vec;
  q: Quat;
}

const applyMoves = (moves: readonly Move[], active: Move | null, amount: number) =>
  CUBIES.map((cubie) => {
    let state: CubieState = { pos: cubie.home, q: IDENTITY };

    for (const move of moves) {
      if (state.pos[move.axis] === move.layer) {
        const turn = axisAngle(move.axis, move.dir * QUARTER);
        state = { pos: roundVec(rotate(turn, state.pos)), q: multiply(turn, state.q) };
      }
    }

    const moving = active !== null && state.pos[active.axis] === active.layer;

    if (moving && active !== null) {
      state = {
        pos: state.pos,
        q: multiply(axisAngle(active.axis, active.dir * QUARTER * amount), state.q),
      };
    }

    return { moving, q: state.q };
  });

const runSequence = (t: number, moves: readonly Move[], step: number) => {
  const { index, progress } = stepTimeline(
    t,
    moves.map(() => step),
  );

  return applyMoves(moves.slice(0, index), moves[index] ?? null, spring(progress * 1.25));
};

const write = (out: Float32Array, i: number, q: Quat, explode: number, light: number) => {
  const o = i * STRIDE;
  const sign = q[3] < 0 ? -1 : 1;
  out[o] = q[0] * sign;
  out[o + 1] = q[1] * sign;
  out[o + 2] = q[2] * sign;
  out[o + 3] = q[3] * sign;
  out[o + 4] = explode;
  out[o + 5] = light;
};

const spin = (t: number, rate: number) =>
  multiply(axisAngle(1, t * rate), axisAngle(0, 0.18 * Math.sin(t * 0.7)));

const layerSpin = (
  out: Float32Array,
  angles: (layer: number) => number,
  lit: (layer: number) => number,
) => {
  for (const [i, cubie] of CUBIES.entries()) {
    const [, layer] = cubie.home;
    write(out, i, axisAngle(1, angles(layer)), 0, lit(layer));
  }
};

const REASON = scrambleThenSolve(7, 5);
const PROCESS = scrambleThenSolve(19, 4);

export const cubeAnimations = [
  "think",
  "reason",
  "process",
  "plan",
  "search",
  "load",
  "assemble",
  "parallel",
] as const;

type CubeAnimation = (typeof cubeAnimations)[number];

const samplers: Record<CubeAnimation, Sampler> = {
  assemble: ({ t }, out) => {
    const q = frac(t / 2.6);
    const apart = spring((q - 0.18) / 0.32, 0.55) - spring((q - 0.58) / 0.36, 0.45);
    const tumble = spin(t, 0.5);

    for (const [i] of CUBIES.entries()) {
      write(out, i, tumble, 0.55 * apart, 0.6 + 0.3 * apart);
    }
  },
  load: ({ t }, out) => {
    layerSpin(
      out,
      (layer) => {
        const phase = t / 1.3 - (1 - layer) * 0.22;

        return QUARTER * (Math.floor(phase) + spring(frac(phase) * 1.4));
      },
      () => 0.6,
    );
  },
  parallel: ({ t }, out) => {
    layerSpin(
      out,
      (layer) => t * (0.6 - layer * 0.8 + (layer === 0 ? -1.5 : 0)),
      () => 0.6,
    );
  },
  plan: ({ t }, out) => {
    const step = Math.floor(t / 0.9);
    const active = step % 3;
    const partial = spring(frac(t / 0.9) * 1.25);
    layerSpin(
      out,
      (layer) => {
        const order = 1 - layer;
        const started = step >= order ? Math.floor((step - order) / 3) + 1 : 0;
        const done = order === active ? started - 1 : started;

        return QUARTER * (done + (order === active ? partial : 0));
      },
      (layer) => (1 - layer === active ? 1 : 0.5),
    );
  },
  process: ({ t }, out) => {
    const view = spin(t, 0.35);

    for (const [i, state] of runSequence(t, PROCESS, 0.42).entries()) {
      write(out, i, multiply(view, state.q), 0, 0.6);
    }
  },
  reason: ({ t }, out) => {
    const view = spin(t, 0.2);

    for (const [i, state] of runSequence(t, REASON, 0.6).entries()) {
      write(out, i, multiply(view, state.q), 0, state.moving ? 1 : 0.5);
    }
  },
  search: ({ t }, out) => {
    const sweep = Math.sin(t * 2.2) * 0.9 + Math.sin(t * 0.7) * 0.5;

    for (const [i, cubie] of CUBIES.entries()) {
      const slice = cubie.home[0] === 0;
      write(out, i, slice ? axisAngle(0, sweep * QUARTER) : IDENTITY, 0, slice ? 1 : 0.45);
    }
  },
  think: ({ t }, out) => {
    const tumble = spin(t, 0.6);

    for (const [i] of CUBIES.entries()) {
      write(out, i, tumble, 0, 0.6);
    }
  },
};

const VIEW = multiply(axisAngle(0, 0.52), axisAngle(1, -0.62));
const LIGHT: Vec = [-0.35, 0.8, 0.5];

interface Quad {
  depth: number;
  alpha: number;
  points: readonly (readonly [number, number])[];
}

const tangents = (normal: Vec) => {
  if (normal[0] !== 0) {
    return [
      [0, 1, 0],
      [0, 0, 1],
    ] as const;
  }

  if (normal[1] !== 0) {
    return [
      [1, 0, 0],
      [0, 0, 1],
    ] as const;
  }

  return [
    [1, 0, 0],
    [0, 1, 0],
  ] as const;
};

const draw = ({ compact, ctx, size }: LoaderPaint, attrs: Float32Array) => {
  const c = size / 2;
  const scale = size * (compact ? 0.19 : 0.165);
  const inset = compact ? 0.44 : 0.4;
  const quads: Quad[] = [];

  for (const [i, cubie] of CUBIES.entries()) {
    const o = i * STRIDE;
    const raw: Quat = [attrs[o] ?? 0, attrs[o + 1] ?? 0, attrs[o + 2] ?? 0, attrs[o + 3] ?? 1];
    const norm = Math.hypot(raw[0], raw[1], raw[2], raw[3]);

    const q = multiply(
      VIEW,
      norm < 1e-3 ? IDENTITY : [raw[0] / norm, raw[1] / norm, raw[2] / norm, raw[3] / norm],
    );

    const spread = 1 + (attrs[o + 4] ?? 0);
    const light = attrs[o + 5] ?? 0.6;

    for (const face of cubie.faces) {
      const normal = rotate(q, face);

      if (normal[2] <= 0.02) {
        continue;
      }

      const [u, v] = tangents(face);

      const center: Vec = [
        cubie.home[0] * spread + face[0] * 0.5,
        cubie.home[1] * spread + face[1] * 0.5,
        cubie.home[2] * spread + face[2] * 0.5,
      ];

      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a = 0, b = 0]) => {
        const p = rotate(q, [
          center[0] + (u[0] * a + v[0] * b) * inset,
          center[1] + (u[1] * a + v[1] * b) * inset,
          center[2] + (u[2] * a + v[2] * b) * inset,
        ]);

        return [c + p[0] * scale, c - p[1] * scale] as const;
      });

      const shade = clamp(normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]);
      quads.push({
        alpha: clamp((0.22 + 0.7 * shade) * Math.min(1, light * 1.5)),
        depth: rotate(q, center)[2],
        points: corners,
      });
    }
  }

  quads.sort((a, b) => a.depth - b.depth);

  for (const quad of quads) {
    ctx.beginPath();

    for (const [index, [x, y]] of quad.points.entries()) {
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.closePath();
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = quad.alpha;
    ctx.fill();
  }
};

export const createCube = () =>
  ({
    angular: [],
    draw,
    length: CUBIES.length,
    sample: (animation, frame, out) => {
      pickSampler(samplers, "think", animation)(frame, out);
    },
    stride: STRIDE,
  }) satisfies LoaderRenderer;
