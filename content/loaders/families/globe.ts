import type { LoaderPaint, LoaderRenderer, Sampler } from "../loader-core";
import { fillDot, pickSampler } from "../loader-core";
import {
  TAU,
  bump,
  clamp,
  easeInOut,
  frac,
  hash,
  smoothstep,
  stepTimeline,
  trail,
  wrapDistance,
} from "../loader-math";

const ROWS = 13;
const TILT = -0.36;
const STRIDE = 4;
const REST_LIGHT = 0.6;

interface GlobePoint {
  col: number;
  lat: number;
  lon: number;
  u: number;
  row: number;
}

const buildPoints = () => {
  const points: GlobePoint[] = [];

  for (let row = 0; row < ROWS; row += 1) {
    const lat = Math.PI / 2 - (Math.PI * (row + 1)) / (ROWS + 1);
    const count = Math.max(4, Math.round(26 * Math.cos(lat)));

    for (let i = 0; i < count; i += 1) {
      points.push({ col: i, lat, lon: (i / count) * TAU + row * 0.37, row, u: row / (ROWS - 1) });
    }
  }

  return points;
};

const REASON_MOVES = 6;
const REASON_STEP = 0.7;

const reasonMove = (index: number) => {
  const scramble = index < REASON_MOVES ? index : 2 * REASON_MOVES - 1 - index;
  const band = Math.floor(hash(scramble, 11) * 3);
  const dir = hash(scramble, 23) < 0.5 ? -1 : 1;

  return { band, dir: index < REASON_MOVES ? dir : -dir };
};

const reasonBandYaw = (t: number) => {
  const yaw = [0, 0, 0];

  const { index, progress } = stepTimeline(
    t,
    Array.from({ length: REASON_MOVES * 2 }, () => REASON_STEP),
  );

  for (let k = 0; k <= index; k += 1) {
    const move = reasonMove(k);
    const amount = k === index ? easeInOut(clamp(progress * 1.4)) : 1;
    yaw[move.band] = (yaw[move.band] ?? 0) + (move.dir * amount * Math.PI) / 2;
  }

  return { active: reasonMove(index).band, yaw };
};

const bandOf = (row: number) => {
  if (row < 4) {
    return 0;
  }

  return row < 9 ? 1 : 2;
};

const write = (
  out: Float32Array,
  index: number,
  yaw: number,
  radial: number,
  light: number,
  vis: number,
) => {
  const o = index * STRIDE;
  out[o] = yaw;
  out[o + 1] = radial;
  out[o + 2] = light;
  out[o + 3] = vis;
};

export const globeAnimations = [
  "think",
  "ponder",
  "process",
  "work",
  "reason",
  "read",
  "transfer",
  "search",
  "compact",
  "parallel",
] as const;

type GlobeAnimation = (typeof globeAnimations)[number];

export const createGlobe = () => {
  const points = buildPoints();

  const each = (out: Float32Array, fn: (point: GlobePoint, index: number) => void) => {
    for (const [index, point] of points.entries()) {
      fn(point, index);
    }

    return out;
  };

  const samplers: Record<GlobeAnimation, Sampler> = {
    compact: ({ t }, out) => {
      const p = smoothstep(0, 0.7, frac(t / 2.6)) * (1 - smoothstep(0.82, 1, frac(t / 2.6)));
      each(out, (pt, i) => {
        const pinch = bump(pt.u - p * 0.5, 0.09) + bump(pt.u - (1 - p * 0.5), 0.09);
        write(out, i, t * 0.25, 1 - 0.28 * Math.min(1.4, pinch), REST_LIGHT + 0.3 * pinch, 1);
      });
    },
    parallel: ({ t }, out) => {
      each(out, (pt, i) => {
        let wave = 0;

        for (let k = 0; k < 3; k += 1) {
          wave += bump(wrapDistance(pt.u * 0.8 - t / 2.2 + k / 3), 0.045);
        }

        write(out, i, t * 0.3, 1 - 0.16 * wave, REST_LIGHT + 0.35 * wave, 1);
      });
    },
    ponder: ({ t }, out) => {
      each(out, (pt, i) => {
        const phase = clamp((frac(t / 3.2) - pt.u * 0.45) * 2.2);
        write(out, i, easeInOut(phase) * TAU, 1, REST_LIGHT, 1);
      });
    },
    process: ({ t }, out) => {
      const p = frac(t / 2.2) * 1.5 - 0.25;
      each(out, (pt, i) => {
        const push = bump(pt.u - p, 0.09);
        write(out, i, 0, 1 + 0.13 * push, REST_LIGHT + 0.25 * push, 1);
      });
    },
    read: ({ t }, out) => {
      const p = frac(t / 2.4) * 1.3 - 0.15;
      each(out, (pt, i) => {
        const band = bump(pt.u - p, 0.055);
        const done = pt.u < p ? 0.12 : 0;
        write(out, i, 0, 1, 0.32 + done + 0.68 * band, 1);
      });
    },
    reason: ({ t }, out) => {
      const { active, yaw } = reasonBandYaw(t);
      each(out, (pt, i) => {
        const band = bandOf(pt.row);
        write(out, i, t * 0.18 + (yaw[band] ?? 0), 1, band === active ? 0.9 : 0.5, 1);
      });
    },
    search: ({ t }, out) => {
      const head = t * 0.22;
      each(out, (pt, i) => {
        const lit = trail(head - pt.lon / TAU, 0.22);
        write(out, i, 0, 1, 0.28 + 0.72 * lit, 1);
      });
    },
    think: ({ t }, out) => {
      each(out, (_pt, i) => {
        write(out, i, t * 0.7, 1, REST_LIGHT, 1);
      });
    },
    transfer: ({ t }, out) => {
      const p = 1.25 - frac(t / 2) * 1.5;
      each(out, (pt, i) => {
        const push = bump(pt.u - p, 0.1);
        const passed = smoothstep(0.08, -0.25, pt.u - p);
        const fadeTop = 1 - passed * smoothstep(0.55, 0, pt.u) * 0.85;
        write(out, i, t * 0.2, 1 + 0.16 * push, REST_LIGHT + 0.35 * push, fadeTop);
      });
    },
    work: ({ t }, out) => {
      const p = frac(t / 1.8) * 1.4 - 0.2;
      each(out, (pt, i) => {
        const pull = bump(pt.u - p, 0.06);
        write(out, i, t * 0.22, 1 - 0.2 * pull, REST_LIGHT + 0.3 * pull, 1);
      });
    },
  };

  const draw = ({ compact, ctx, size }: LoaderPaint, attrs: Float32Array) => {
    const c = size / 2;
    const radius = size * 0.4;
    const base = compact ? Math.max(0.55, size * 0.034) : Math.max(0.6, size * 0.011);
    const cosT = Math.cos(TILT);
    const sinT = Math.sin(TILT);

    for (const [i, pt] of points.entries()) {
      if (compact && (pt.row % 2 === 1 || pt.col % 2 === 1)) {
        continue;
      }

      const o = i * STRIDE;
      const yaw = attrs[o] ?? 0;
      const radial = attrs[o + 1] ?? 1;
      const light = attrs[o + 2] ?? REST_LIGHT;
      const vis = attrs[o + 3] ?? 1;
      const lon = pt.lon + yaw;
      const cl = Math.cos(pt.lat);
      const x = cl * Math.sin(lon);
      const y = Math.sin(pt.lat);
      const z = cl * Math.cos(lon);
      const y2 = y * cosT - z * sinT;
      const z2 = y * sinT + z * cosT;
      const depth = (z2 + 1) / 2;
      ctx.globalAlpha = clamp(vis * (0.1 + 0.9 * depth) * Math.min(1, light * 1.45));
      fillDot(
        ctx,
        c + x * radius * radial,
        c - y2 * radius * radial,
        base * (0.45 + 0.55 * depth) * (0.75 + 0.55 * light),
        false,
      );
    }
  };

  return {
    angular: [0],
    draw,
    length: points.length,
    sample: (animation, frame, out) => {
      pickSampler(samplers, "think", animation)(frame, out);
    },
    stride: STRIDE,
  } satisfies LoaderRenderer;
};
