import type { LoaderPaint, LoaderRenderer, Sampler } from "../loader-core";
import { pickSampler } from "../loader-core";
import {
  TAU,
  bump,
  clamp,
  easeInOut,
  frac,
  lerp,
  noise3,
  pulse,
  recentTokens,
  smoothstep,
} from "../loader-math";

const RINGS = 6;
const SEGMENTS = 120;
const STRIDE = 5;
const INNER = 0.22;

const baseOf = (index: number) => INNER + ((1 - INNER) * index) / (RINGS - 1);

const write = (
  out: Float32Array,
  index: number,
  values: { amp: number; rot?: number; rs?: number; alpha: number; freq?: number },
) => {
  const o = index * STRIDE;
  out[o] = values.amp;
  out[o + 1] = values.rot ?? 0;
  out[o + 2] = values.rs ?? 1;
  out[o + 3] = values.alpha;
  out[o + 4] = values.freq ?? 1;
};

const restAlpha = (f: number) => 0.32 + 0.68 * f;

export const noiseAnimations = [
  "think",
  "respond",
  "listen",
  "ponder",
  "decide",
  "voice",
  "transfer",
  "stream",
  "analyze",
  "search",
] as const;

type NoiseAnimation = (typeof noiseAnimations)[number];

const each = (fn: (f: number, index: number) => void) => {
  for (let i = 0; i < RINGS; i += 1) {
    fn(i / (RINGS - 1), i);
  }
};

const samplers: Record<NoiseAnimation, Sampler> = {
  analyze: ({ t }, out) => {
    const focus = 0.5 + 0.4 * Math.sin(t * 0.7);
    const focusBase = INNER + (1 - INNER) * focus;
    each((f, i) => {
      const near = bump(f - focus, 0.17);
      const pulled = focusBase + (baseOf(i) - focusBase) * 0.55;
      write(out, i, {
        alpha: 0.18 + 0.82 * near,
        amp: 0.25 + 0.75 * (1 - near),
        rs: pulled / baseOf(i),
      });
    });
  },
  decide: ({ t }, out) => {
    const q = frac(t / 3.4);
    let close = 1;

    if (q < 0.35) {
      close = easeInOut(q / 0.35);
    } else if (q >= 0.6) {
      close = 1 - easeInOut((q - 0.6) / 0.4);
    }

    each((f, i) => {
      write(out, i, {
        alpha: lerp(restAlpha(f), 1, close),
        amp: 1 - 0.92 * close,
        rs: lerp(1, 0.62 / baseOf(i), close),
      });
    });
  },
  listen: ({ t }, out) => {
    const swell = pulse(t / 4.2);
    each((f, i) => {
      write(out, i, { alpha: restAlpha(f), amp: 0.06 + 1.1 * swell });
    });
  },
  ponder: ({ t }, out) => {
    const lag = 0.9 + 0.5 * Math.sin(t * 0.8);
    each((f, i) => {
      write(out, i, { alpha: restAlpha(f), amp: 0.9, rot: t * 0.9 - (1 - f) * lag });
    });
  },
  respond: ({ t }, out) => {
    const p = frac(t / 2) * 1.5 - 0.2;
    each((f, i) => {
      const push = bump(f - p, 0.18);
      write(out, i, {
        alpha: clamp(restAlpha(f) + 0.3 * push),
        amp: 0.6 + 0.9 * push,
        rs: 1 + (0.07 * push) / baseOf(i),
      });
    });
  },
  search: ({ t }, out) => {
    const p = frac(t / 3.2) * 1.8;
    const calm = 1 - smoothstep(1.35, 1.8, p);
    each((f, i) => {
      const grow = smoothstep(f, f + 0.18, p) * calm;
      write(out, i, { alpha: restAlpha(f), amp: 0.12 + 1.15 * grow, freq: 1 + 2.4 * grow });
    });
  },
  stream: ({ t }, out) => {
    const ages = recentTokens(t, 1.4);
    each((f, i) => {
      let push = 0;

      for (const age of ages) {
        const pos = age / 1.2;
        push += bump(f - pos, 0.12) * (1 - Math.min(1, pos) * 0.6);
      }

      write(out, i, {
        alpha: clamp(restAlpha(f) + 0.3 * push),
        amp: 0.45 + 0.8 * push,
        rs: 1 + (0.05 * push) / baseOf(i),
      });
    });
  },
  think: (_frame, out) => {
    each((f, i) => {
      write(out, i, { alpha: restAlpha(f), amp: 1 });
    });
  },
  transfer: ({ t }, out) => {
    each((_f, i) => {
      const pos = frac(i / RINGS + t / 3.2);
      write(out, i, {
        alpha: Math.sin(Math.PI * pos),
        amp: 0.05 + 1.2 * pos,
        rs: (0.1 + 0.9 * pos) / baseOf(i),
      });
    });
  },
  voice: ({ level }, out) => {
    each((f, i) => {
      write(out, i, {
        alpha: restAlpha(f),
        amp: 0.08 + 1.7 * level * (0.65 + 0.35 * f),
        freq: 1.2,
      });
    });
  },
};

const draw = ({ compact, ctx, size, t }: LoaderPaint, attrs: Float32Array) => {
  const c = size / 2;
  const radius = size * 0.4;
  ctx.lineWidth = Math.max(1, size * 0.008);

  for (let i = 0; i < RINGS; i += 1) {
    if (compact && i % 2 === 0) {
      continue;
    }

    const o = i * STRIDE;
    const amp = attrs[o] ?? 0;
    const rot = attrs[o + 1] ?? 0;
    const rs = attrs[o + 2] ?? 1;
    const freq = (attrs[o + 4] ?? 1) * 1.3;
    const ringRadius = radius * baseOf(i) * rs;
    ctx.globalAlpha = clamp(attrs[o + 3] ?? 0);
    ctx.beginPath();

    for (let s = 0; s <= SEGMENTS; s += 1) {
      const theta = (s / SEGMENTS) * TAU;

      const wobble = noise3(
        Math.cos(theta) * freq + i * 3.1,
        Math.sin(theta) * freq + i * 1.7,
        t * 0.35,
      );

      const r = Math.max(0, ringRadius + amp * radius * 0.085 * wobble);
      const x = c + Math.cos(theta + rot) * r;
      const y = c + Math.sin(theta + rot) * r;

      if (s === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.stroke();
  }
};

export const createNoiseRings = () =>
  ({
    angular: [1],
    draw,
    length: RINGS,
    sample: (animation, frame, out) => {
      pickSampler(samplers, "think", animation)(frame, out);
    },
    stride: STRIDE,
  }) satisfies LoaderRenderer;
