import type { LoaderFrame, LoaderPaint, LoaderRenderer, Sampler } from "../loader-core";
import { pickSampler } from "../loader-core";
import {
  bump,
  clamp,
  easeOut,
  frac,
  hash,
  pulse,
  recentTokens,
  trail,
  wrapDistance,
} from "../loader-math";

const STRIDE = 3;
const RING_BARS = 48;
const WAVE_BARS = 13;

const write = (out: Float32Array, i: number, len: number, alpha: number, offset = 0) => {
  const o = i * STRIDE;
  out[o] = len;
  out[o + 1] = alpha;
  out[o + 2] = offset;
};

const typedSpan = (t: number) => {
  const q = frac(t / 4.2);

  if (q < 0.75) {
    const bursts = (q / 0.75) * 9;

    return { from: 0, to: (Math.floor(bursts) + easeOut(frac(bursts) * 3)) / 9 };
  }

  return { from: clamp((q - 0.78) / 0.2), to: 1 };
};

const pingFront = (t: number) => {
  const q = frac(t / 2.2);

  if (q < 0.45) {
    return { amp: 1, pos: q / 0.45 };
  }

  return { amp: q > 0.5 && q < 0.95 ? 0.45 : 0, pos: 1 - (q - 0.5) / 0.45 };
};

const planState = (t: number, steps: number, position: number) => {
  const step = Math.floor(t / 1.1) % (steps + 1);
  const sweep = frac(t / 1.1);
  const seg = Math.min(steps - 1, Math.floor(position * steps));
  const local = frac(position * steps);

  if (step === steps) {
    return { lit: 1 - 0.6 * pulse(sweep * 2), local };
  }

  if (seg < step) {
    return { lit: 1, local };
  }

  if (seg > step) {
    return { lit: 0, local };
  }

  return { lit: local <= sweep ? 1 : 0.35 * bump(local - sweep, 0.08), local };
};

export const barAnimations = [
  "think",
  "parallel",
  "read",
  "write",
  "search",
  "stream",
  "transfer",
  "ping",
  "plan",
] as const;

type BarAnimation = (typeof barAnimations)[number];

export const waveAnimations = [
  "think",
  "idle",
  "process",
  "load",
  "read",
  "write",
  "upload",
  "edit",
  "plan",
  "reason",
  "search",
  "ping",
] as const;

type WaveAnimation = (typeof waveAnimations)[number];

const forBars = (
  count: number,
  out: Float32Array,
  fn: (position: number, index: number) => readonly [number, number, number?],
) => {
  for (let i = 0; i < count; i += 1) {
    const [len, alpha, offset] = fn(i / count, i);
    write(out, i, len, alpha, offset);
  }
};

const ringSampler = (fn: (frame: LoaderFrame, a: number) => readonly [number, number, number?]) => {
  const sampler: Sampler = (frame, out) => {
    forBars(RING_BARS, out, (a) => fn(frame, a));
  };

  return sampler;
};

const ringSamplers: Record<BarAnimation, Sampler> = {
  parallel: ringSampler(({ t }, a) => {
    let w = 0;

    for (let j = 0; j < 3; j += 1) {
      w += bump(wrapDistance(a - t * 0.3 - j / 3), 0.035);
    }

    return [0.6 + 0.3 * w, 0.18 + 0.82 * w, 0.9 * w];
  }),
  ping: ringSampler(({ t }, a) => {
    const { amp, pos } = pingFront(t);
    const w = amp * bump(Math.min(a, 1 - a) - pos * 0.5, 0.03);

    return [0.6 + 0.3 * w, 0.15 + 0.85 * w, 0.6 * w];
  }),
  plan: ringSampler(({ t }, a) => {
    const { lit, local } = planState(t, 6, a);

    return [local > 0.86 ? 0 : 0.6 + 0.15 * lit, 0.14 + 0.76 * lit];
  }),
  read: ringSampler(({ t }, a) => {
    const h = t * 0.18;
    const lit = bump(wrapDistance(a - h), 0.025);

    return [0.6 + 0.25 * lit, 0.14 + 0.86 * lit + 0.22 * trail(h - a, 0.5)];
  }),
  search: ringSampler(({ t }, a) => {
    const h = 0.3 * t + 0.11 * Math.sin(Math.PI * 2 * t * 0.7);
    const lit = bump(wrapDistance(a - h), 0.035);

    return [0.6 + 0.35 * lit, 0.14 + 0.86 * lit];
  }),
  stream: (frame, out) => {
    const ages = recentTokens(frame.t, 1.2);
    forBars(RING_BARS, out, (a) => {
      let w = 0;

      for (const age of ages) {
        w += bump(wrapDistance(a - age * 0.7), 0.018) * (1 - age / 1.2);
      }

      return [0.6 + 0.3 * w, 0.14 + 0.86 * w];
    });
  },
  think: ringSampler(({ t }, a) => {
    const d = trail(t * 0.7 - a, 0.4);

    return [0.55 + 0.45 * d, 0.14 + 0.86 * d];
  }),
  transfer: ringSampler(({ t, progress }, a) => {
    const lead = bump(a - progress, 0.015) * (progress < 1 ? 1 : 0);

    return [0.6 + 0.5 * lead * pulse(t * 2.5), a < progress ? 0.86 : 0.14 + 0.6 * lead];
  }),
  write: ringSampler(({ t }, a) => {
    const { from, to } = typedSpan(t);
    const on = a >= from && a < to ? 1 : 0;
    const head = on * bump(a - to, 0.02);

    return [0.6 + 0.4 * head, 0.14 + 0.76 * on];
  }),
};

const waveSampler = (
  fn: (frame: LoaderFrame, x: number, k: number) => readonly [number, number],
) => {
  const sampler: Sampler = (frame, out) => {
    for (let k = 0; k < WAVE_BARS; k += 1) {
      const [len, alpha] = fn(frame, k / (WAVE_BARS - 1), k);
      write(out, k, len, alpha);
    }
  };

  return sampler;
};

const waveSamplers: Record<WaveAnimation, Sampler> = {
  edit: waveSampler(({ t }, _x, k) => {
    const step = Math.floor(t / 0.55);
    const age = frac(t / 0.55);
    const spot = Math.floor(hash(step, 4) * WAVE_BARS);
    const last = Math.floor(hash(step - 1, 4) * WAVE_BARS);
    const pop = (k === spot ? (1 - age) ** 2 : 0) + (k === last ? 0.25 * (1 - age) : 0);

    return [0.14 + 0.72 * pop, 0.45 + 0.55 * Math.min(1, pop * 2)];
  }),
  idle: waveSampler(({ t }) => [0.1 + 0.07 * pulse(t / 2.4), 0.7]),
  load: waveSampler(({ t }, x) => {
    const local = frac(t / 1.9) - x * 0.55;
    const b = local > 0 && local < 0.28 ? Math.sin((Math.PI * local) / 0.28) : 0;

    return [0.12 + 0.7 * b, 0.55 + 0.45 * b];
  }),
  ping: waveSampler(({ t }, x) => {
    const { amp, pos } = pingFront(t);
    const w = amp * bump(Math.abs(x - 0.5) * 2 - pos, 0.12);

    return [0.12 + 0.65 * w, 0.4 + 0.6 * w];
  }),
  plan: waveSampler(({ t }, x) => {
    const { lit } = planState(t, 4, Math.min(0.999, x));

    return [0.14 + 0.4 * lit, 0.3 + 0.7 * lit];
  }),
  process: waveSampler(({ t }, x) => [0.18 + 0.6 * pulse(t * 0.9 - x), 0.9]),
  read: waveSampler(({ t }, x) => {
    const w = bump(x - (frac(t / 1.6) * 1.3 - 0.15), 0.08);

    return [0.12 + 0.5 * w, 0.35 + 0.65 * w];
  }),
  reason: waveSampler(({ t }, x) => {
    const p = frac(t / 1.8);
    const w = bump(x - p, 0.09) + bump(x - (1 - p), 0.09);

    return [0.12 + 0.6 * w, 0.4 + 0.6 * Math.min(1, w)];
  }),
  search: waveSampler(({ t }, x) => {
    const pos = 0.5 + 0.42 * Math.sin(t * 1.3) + 0.1 * Math.sin(t * 4.1);
    const w = bump(x - pos, 0.06);

    return [0.12 + 0.65 * w, 0.4 + 0.6 * w];
  }),
  think: waveSampler(({ t }, _x, k) => {
    const sway = Math.abs(0.6 * Math.sin(t * 2.1 + k * 1.3) + 0.4 * Math.sin(t * 3.3 + k * 0.7));

    return [0.15 + 0.65 * sway, 0.9];
  }),
  upload: waveSampler(({ t, progress }, x) => {
    const lead = bump(x - progress, 0.05) * (progress < 1 ? 1 : 0);

    return [x <= progress ? 0.5 + 0.3 * lead * pulse(t * 2.5) : 0.1, x <= progress ? 0.9 : 0.3];
  }),
  write: waveSampler(({ t }, x) => {
    const { from, to } = typedSpan(t);
    const on = x >= from && x <= to ? 1 : 0;
    const head = on * bump(x - to, 0.06);

    return [0.12 + 0.3 * on + 0.4 * head, 0.3 + 0.7 * on];
  }),
};

const drawRing = ({ compact, ctx, size }: LoaderPaint, attrs: Float32Array) => {
  const c = size / 2;
  const inner = size * (compact ? 0.2 : 0.25);
  const reach = size * (compact ? 0.22 : 0.11);
  ctx.lineWidth = compact ? Math.max(1, size * 0.07) : Math.max(1, size * 0.011);
  ctx.lineCap = "round";

  for (let i = 0; i < RING_BARS; i += compact ? 4 : 1) {
    const o = i * STRIDE;
    const len = attrs[o] ?? 0;
    const angle = (i / RING_BARS) * Math.PI * 2 - Math.PI / 2;
    const start = inner + size * 0.045 * (attrs[o + 2] ?? 0);
    const end = start + reach * len;

    if (len <= 0.02) {
      continue;
    }

    ctx.globalAlpha = clamp(attrs[o + 1] ?? 0);
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(angle) * start, c + Math.sin(angle) * start);
    ctx.lineTo(c + Math.cos(angle) * end, c + Math.sin(angle) * end);
    ctx.stroke();
  }
};

const drawWave = ({ compact, ctx, size }: LoaderPaint, attrs: Float32Array) => {
  const pitch = (size * 0.62) / (WAVE_BARS - 1);
  const left = size / 2 - (pitch * (WAVE_BARS - 1)) / 2;
  const width = Math.max(1, pitch * (compact ? 0.9 : 0.42));
  ctx.lineWidth = width;
  ctx.lineCap = "round";

  for (let k = 0; k < WAVE_BARS; k += compact ? 2 : 1) {
    const o = k * STRIDE;
    const half = Math.max(0.5, (size * 0.5 * clamp(attrs[o] ?? 0, 0, 1.2)) / 2);
    const x = left + k * pitch;
    ctx.globalAlpha = clamp(attrs[o + 1] ?? 0);
    ctx.beginPath();
    ctx.moveTo(x, size / 2 - half);
    ctx.lineTo(x, size / 2 + half);
    ctx.stroke();
  }
};

export const createBarRing = () =>
  ({
    angular: [],
    draw: drawRing,
    length: RING_BARS,
    sample: (animation, frame, out) => {
      pickSampler(ringSamplers, "think", animation)(frame, out);
    },
    stride: STRIDE,
  }) satisfies LoaderRenderer;

export const createWaveBars = () =>
  ({
    angular: [],
    draw: drawWave,
    length: WAVE_BARS,
    sample: (animation, frame, out) => {
      pickSampler(waveSamplers, "think", animation)(frame, out);
    },
    stride: STRIDE,
  }) satisfies LoaderRenderer;
