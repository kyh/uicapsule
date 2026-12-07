import type { LoaderPaint, LoaderRenderer, Sampler } from "../loader-core";
import { pickSampler } from "../loader-core";
import {
  TAU,
  bump,
  clamp,
  easeInOut,
  frac,
  hash,
  smoothstep,
  spring,
  wrapDistance,
} from "../loader-math";

const RINGS = 3;
const CUTS = 3;
const STRIDE = 8;
const SPAN = TAU / CUTS;
const GAP = (30 / 360) * TAU;
const ARC = SPAN - GAP;

interface ArcValues {
  rot: number;
  cut?: number;
  head?: number;
  tail?: number;
  rs?: number;
  alpha?: number;
  fade?: number;
  lit?: number;
}

const restAlpha = (i: number) => 1 - 0.3 * i;

const dirOf = (i: number) => (i % 2 === 0 ? 1 : -1);

const write = (out: Float32Array, i: number, v: ArcValues) => {
  const o = i * STRIDE;
  out[o] = v.rot;
  out[o + 1] = v.cut ?? 1;
  out[o + 2] = v.head ?? 1;
  out[o + 3] = v.tail ?? 0;
  out[o + 4] = v.rs ?? 1;
  out[o + 5] = v.alpha ?? restAlpha(i);
  out[o + 6] = v.fade ?? 0;
  out[o + 7] = v.lit ?? 0;
};

const each = (fn: (i: number, dir: number) => void) => {
  for (let i = 0; i < RINGS; i += 1) {
    fn(i, dirOf(i));
  }
};

const lockPosition = (step: number, i: number) =>
  step % 10 >= 8 ? 0 : ((Math.floor(hash(step, i, 3) * 5) - 2) * SPAN) / 4;

export const arcAnimations = [
  "load",
  "work",
  "plan",
  "assemble",
  "process",
  "run",
  "think",
  "search",
  "write",
  "parallel",
  "transfer",
] as const;

type ArcAnimation = (typeof arcAnimations)[number];

const samplers: Record<ArcAnimation, Sampler> = {
  assemble: ({ t }, out) => {
    each((i, dir) => {
      const ph = frac(t / 3 - i * 0.14);
      const closed = smoothstep(0.15, 0.35, ph) * (1 - smoothstep(0.55, 0.75, ph));
      write(out, i, { cut: 1 - closed, rot: dir * t * 0.4 });
    });
  },
  load: ({ t }, out) => {
    each((i, dir) => {
      write(out, i, { rot: dir * t * TAU * 0.3 * (1 - i * 0.12) });
    });
  },
  parallel: ({ t }, out) => {
    const cycle = Math.floor(t / 4.5);
    const q = frac(t / 4.5);
    each((i, dir) => {
      const finish = 0.35 + 0.5 * hash(cycle, i, 9);
      const closed = Math.max(smoothstep(finish, finish + 0.08, q), 1 - smoothstep(0, 0.06, q));
      write(out, i, {
        alpha: restAlpha(i) * (1 - 0.6 * closed),
        cut: 1 - closed,
        rot: dir * (0.8 + 0.6 * i) * TAU * 0.25 * Math.min(q, finish) * 4.5,
      });
    });
  },
  plan: ({ t }, out) => {
    const step = Math.floor(t / 0.9);
    const active = step % RINGS;
    const partial = spring(frac(t / 0.9) * 1.25);
    each((i, dir) => {
      const started = step >= i ? Math.floor((step - i) / RINGS) + 1 : 0;
      const done = i === active ? started - 1 : started;
      const turn = done + (i === active ? partial : 0);
      write(out, i, { alpha: i === active ? 1 : restAlpha(i) * 0.75, rot: dir * SPAN * turn });
    });
  },
  process: ({ t }, out) => {
    each((i, dir) => {
      const pull = bump(wrapDistance(t / 1.8 - i * 0.16), 0.09);
      write(out, i, {
        alpha: clamp(restAlpha(i) + 0.25 * pull),
        rot: dir * t * 0.8,
        rs: 1 - 0.14 * pull,
      });
    });
  },
  run: ({ t }, out) => {
    each((i, dir) => {
      write(out, i, { rot: dir * t * TAU * 0.12 * (i + 1) });
    });
  },
  search: ({ t }, out) => {
    const step = Math.floor(t / 0.32);
    const q = spring(frac(t / 0.32) * 1.6);
    const aligned = step % 10 >= 8;
    each((i, dir) => {
      const from = lockPosition(step - 1, i);
      const to = lockPosition(step, i);
      write(out, i, {
        alpha: aligned ? 1 : restAlpha(i) * 0.8,
        rot: dir * (from + (to - from) * q),
      });
    });
  },
  think: ({ t }, out) => {
    each((i, dir) => {
      write(out, i, { fade: 1, rot: dir * t * 1.8 * (1 - i * 0.1) });
    });
  },
  transfer: ({ t, progress }, out) => {
    each((i, dir) => {
      if (i === 0) {
        write(out, i, { alpha: 0.22, cut: 0, lit: progress, rot: 0 });

        return;
      }

      write(out, i, { alpha: restAlpha(i) * 0.7, rot: dir * t * 1.2 });
    });
  },
  work: ({ t }, out) => {
    each((i, dir) => {
      const cycles = t / 1.5 + i * 0.17;
      const p = frac(cycles);
      write(out, i, {
        head: 0.3 + 0.7 * spring(p * 2),
        rot: dir * (t * 1.6 + Math.floor(cycles) * 0.7 * ARC),
        tail: 0.7 * easeInOut(clamp(p * 2 - 1)),
      });
    });
  },
  write: ({ t }, out) => {
    each((i, dir) => {
      const ph = frac(t / 2.4 - i * 0.18);
      write(out, i, {
        head: spring(ph * 2.2),
        rot: dir * t * 0.5,
        tail: easeInOut(clamp(ph * 2.2 - 1.1)),
      });
    });
  },
};

const FADE_STEPS = 14;

const draw = ({ compact, ctx, size }: LoaderPaint, attrs: Float32Array) => {
  const c = size / 2;
  const width = compact ? Math.max(1, size * 0.07) : Math.max(1, size * 0.0095);
  ctx.lineWidth = width;
  ctx.lineCap = "butt";

  for (let i = 0; i < RINGS; i += 1) {
    if (compact && i === 1) {
      continue;
    }

    const o = i * STRIDE;
    const rot = attrs[o] ?? 0;
    const cut = clamp(attrs[o + 1] ?? 1, 0, 1.6);
    const head = clamp(attrs[o + 2] ?? 1);
    const tail = clamp(attrs[o + 3] ?? 0);
    const scale = Math.max(0, attrs[o + 4] ?? 1);
    const radius = size * (compact ? 0.4 - i * 0.12 : 0.34 - i * 0.07) * scale;
    const alpha = clamp(attrs[o + 5] ?? 1);
    const fade = clamp(attrs[o + 6] ?? 0);
    const lit = clamp(attrs[o + 7] ?? 0);
    const gap = GAP * cut;
    const length = SPAN - gap;

    if (head > tail && radius > 0) {
      for (let k = 0; k < CUTS; k += 1) {
        const start = rot + k * SPAN + gap / 2 - Math.PI / 2;
        const from = start + length * tail;
        const to = start + length * head;

        if (fade <= 0.01) {
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(c, c, radius, from, to);
          ctx.stroke();
          continue;
        }

        for (let s = 0; s < FADE_STEPS; s += 1) {
          const a = from + ((to - from) * s) / FADE_STEPS;
          const b = from + ((to - from) * (s + 1.05)) / FADE_STEPS;
          ctx.globalAlpha = alpha * (1 - fade * 0.9 * (1 - (s + 1) / FADE_STEPS));
          ctx.beginPath();
          ctx.arc(c, c, radius, a, b);
          ctx.stroke();
        }
      }
    }

    if (lit > 0.002) {
      ctx.globalAlpha = 1;
      ctx.lineWidth = width * 1.6;
      ctx.beginPath();
      ctx.arc(c, c, radius, -Math.PI / 2, -Math.PI / 2 + lit * TAU);
      ctx.stroke();
      ctx.lineWidth = width;
    }
  }
};

export const createArcRings = () =>
  ({
    angular: [0],
    draw,
    length: RINGS,
    sample: (animation, frame, out) => {
      pickSampler(samplers, "load", animation)(frame, out);
    },
    stride: STRIDE,
  }) satisfies LoaderRenderer;
