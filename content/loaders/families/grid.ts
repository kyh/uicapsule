import type { LoaderPaint, LoaderRenderer, Sampler } from "../loader-core";
import { fillDot, pickSampler } from "../loader-core";
import {
  TAU,
  bump,
  clamp,
  easeInOut,
  frac,
  hash,
  pulse,
  smoothstep,
  spring,
  stepTimeline,
  trail,
} from "../loader-math";

const STRIDE = 2;

interface GridDot {
  x: number;
  y: number;
  col: number;
  row: number;
  colNorm: number;
  ring: number;
  angle: number;
  order: number;
}

const buildDots = (outline: "square" | "circle", n: number) => {
  const dots: GridDot[] = [];
  const span = n - 1;

  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      const x = (col / span) * 2 - 1;
      const y = (row / span) * 2 - 1;
      const dist = Math.hypot(x, y);

      if (outline === "circle" && dist > 1.04) {
        continue;
      }

      const snakeCol = row % 2 === 0 ? col : span - col;
      dots.push({
        angle: frac(Math.atan2(x, -y) / TAU),
        col,
        colNorm: col / span,
        order: (row * n + snakeCol) / (n * n - 1),
        ring: outline === "square" ? Math.max(Math.abs(x), Math.abs(y)) : Math.min(1, dist),
        row,
        x,
        y,
      });
    }
  }

  return dots;
};

const PLAN_STOPS = [0.32, 0.22, 0.66, 1, 0] as const;
const PLAN_DURATIONS = [1, 0.6, 0.45, 0.5, 1.1, 0.6, 0.9, 0.6, 0.5] as const;

const planCursor = (t: number) => {
  const { index, progress } = stepTimeline(t, PLAN_DURATIONS);
  const moveIndex = Math.floor(index / 2);
  const moving = index % 2 === 0;
  const from = moveIndex === 0 ? 0 : (PLAN_STOPS[moveIndex - 1] ?? 0);
  const to = PLAN_STOPS[moveIndex] ?? 0;

  if (index === PLAN_DURATIONS.length - 1) {
    return { blink: 0, cursor: 1, fade: 1 - easeInOut(progress) };
  }

  return {
    blink: moving ? 0 : pulse(progress * 2),
    cursor: moving ? from + (to - from) * spring(progress) : to,
    fade: 1,
  };
};

const editRows = (cycle: number, n: number) => {
  const first = Math.floor(hash(cycle, 1) * n);
  const second = (first + 2 + Math.floor(hash(cycle, 2) * 2)) % n;
  const third = (second + 1 + Math.floor(hash(cycle, 3) * 2)) % n;

  return [first, second, third];
};

const write = (out: Float32Array, index: number, scale: number, alpha: number) => {
  out[index * STRIDE] = scale;
  out[index * STRIDE + 1] = alpha;
};

const swell = (out: Float32Array, index: number, amount: number) => {
  write(out, index, 0.42 + 0.72 * amount, 0.28 + 0.72 * amount);
};

export const squareAnimations = [
  "think",
  "idle",
  "process",
  "load",
  "read",
  "edit",
  "stream",
  "plan",
] as const;

export const circleAnimations = [
  "think",
  "idle",
  "process",
  "load",
  "ping",
  "upload",
  "await",
  "search",
] as const;

type GridAnimation = (typeof squareAnimations)[number] | (typeof circleAnimations)[number];

export const createGrid = (outline: "square" | "circle") => {
  const n = outline === "square" ? 9 : 11;
  const dots = buildDots(outline, n);
  const span = n - 1;

  const each = (fn: (dot: GridDot, index: number) => void) => {
    for (const [index, dot] of dots.entries()) {
      fn(dot, index);
    }
  };

  const samplers: Record<GridAnimation, Sampler> = {
    await: ({ t }, out) => {
      const ph = frac(t / 1.7);
      const beat = bump(ph - 0.1, 0.045) + 0.65 * bump(ph - 0.26, 0.05);
      each((dot, i) => {
        const core = bump(dot.ring, 0.3);
        write(out, i, 0.36 + core * (0.2 + 0.75 * beat), 0.16 + core * (0.35 + 0.55 * beat));
      });
    },
    edit: ({ t }, out) => {
      const period = 3.6;
      const q = frac(t / period);
      const rows = editRows(Math.floor(t / period), n);
      const fadeOut = 1 - smoothstep(0.8, 0.97, q);
      each((dot, i) => {
        const line = rows.indexOf(dot.row);

        if (line === -1) {
          write(out, i, 0.4, 0.22);

          return;
        }

        const typed = clamp((q - line * 0.24) / 0.2);
        const on = dot.colNorm <= typed + 0.001 && typed > 0 ? 1 : 0;
        const head = on * bump(dot.colNorm - typed, 0.08) * (typed < 1 ? 1 : 0);
        write(out, i, 0.4 + on * fadeOut * (0.42 + 0.3 * head), 0.22 + on * fadeOut * 0.78);
      });
    },
    idle: ({ t }, out) => {
      each((dot, i) => {
        const b = pulse(t / 2.6 - dot.ring * 0.2);
        write(out, i, 0.42 + 0.34 * b, 0.32 + 0.42 * b);
      });
    },
    load: ({ t }, out) => {
      const q = frac(t / 3.2);

      const level =
        q < 0.42 ? easeInOut(q / 0.42) * 1.15 : 1.15 - easeInOut((q - 0.55) / 0.42) * 1.15;

      each((dot, i) => {
        const filled = q >= 0.42 && q < 0.55 ? 1 : smoothstep(level + 0.1, level - 0.1, dot.ring);
        write(out, i, 0.4 + 0.5 * filled, 0.26 + 0.7 * filled);
      });
    },
    ping: ({ t }, out) => {
      const q = frac(t / 2.2);
      const outward = q < 0.45;
      const pos = outward ? (q / 0.45) * 1.15 : 1.15 - ((q - 0.5) / 0.45) * 1.15;
      const echo = q > 0.5 && q < 0.95 ? 0.45 : 0;
      const amp = outward ? 1 : echo;
      each((dot, i) => {
        swell(out, i, amp * bump(dot.ring - pos, 0.12));
      });
    },
    plan: ({ t }, out) => {
      const { blink, cursor, fade } = planCursor(t);
      each((dot, i) => {
        const done = dot.order <= cursor ? fade : 0;
        const head = bump(dot.order - cursor, 0.012) * fade;
        const dim = 1 - blink * 0.5;
        write(out, i, 0.4 + 0.36 * done + 0.35 * head, 0.22 + (0.7 * done + 0.1 * head) * dim);
      });
    },
    process: ({ t }, out) => {
      each((dot, i) => {
        const b = pulse(t / 2 - ((dot.x + 1) / 2) * 0.55);
        write(out, i, 0.38 + 0.5 * b, 0.28 + 0.62 * b);
      });
    },
    read: ({ t }, out) => {
      const c = frac(t / (n * 0.45)) * n;
      const current = Math.floor(c);
      const pos = frac(c);
      each((dot, i) => {
        if (dot.row < current) {
          write(out, i, 0.5, 0.48);

          return;
        }

        if (dot.row > current) {
          write(out, i, 0.4, 0.2);

          return;
        }

        const lit = trail(pos * 1.15 - dot.colNorm, 0.4);
        write(out, i, 0.42 + 0.55 * lit, 0.22 + 0.78 * lit);
      });
    },
    search: ({ t }, out) => {
      const head = t * 0.42;
      each((dot, i) => {
        swell(out, i, trail(head - dot.angle, 0.32) * smoothstep(0, 0.2, dot.ring));
      });
    },
    stream: ({ t }, out) => {
      const step = t / 0.3;
      const latest = Math.floor(step);
      const reveal = clamp(frac(step) * 3);
      each((dot, i) => {
        const age = span - dot.row;
        const line = latest - age;
        const length = hash(line, 5) < 0.14 ? 0 : 0.2 + 0.8 * hash(line, 7);
        const shown = age === 0 ? length * reveal : length;
        const on = dot.colNorm <= shown && shown > 0 ? 1 : 0;
        write(out, i, 0.36 + on * 0.38, 0.12 + on * Math.max(0.16, 0.88 - age * 0.11));
      });
    },
    think: ({ t }, out) => {
      const p = frac(t / 1.8) * 1.4 - 0.18;
      each((dot, i) => {
        swell(out, i, bump(dot.ring - p, 0.13));
      });
    },
    upload: ({ t }, out) => {
      const q = frac(t / 2.3);
      const pos = 1.15 - (q / 0.78) * 1.15;
      const pop = bump(q - 0.84, 0.035);
      const gone = smoothstep(0.86, 0.9, q) * (1 - smoothstep(0.94, 1, q));
      each((dot, i) => {
        const ring = q < 0.8 ? bump(dot.ring - pos, 0.12) : 0;
        const core = dot.ring < 0.22 ? 1 : 0;
        const scale = 0.42 + 0.6 * ring + core * (0.9 * pop - 0.4 * gone);
        const alpha = 0.26 + 0.7 * ring + core * (0.7 * pop - 0.24 * gone);
        write(out, i, scale, alpha);
      });
    },
  };

  const draw = ({ compact, ctx, size }: LoaderPaint, attrs: Float32Array) => {
    const pad = size * 0.14;
    const cell = (size - pad * 2) / span;
    const base = cell * (compact ? 0.8 : 0.36);

    for (const [i, dot] of dots.entries()) {
      if (compact && (dot.col % 2 === 1 || dot.row % 2 === 1)) {
        continue;
      }

      ctx.globalAlpha = clamp(attrs[i * STRIDE + 1] ?? 0);
      fillDot(
        ctx,
        pad + dot.col * cell,
        pad + dot.row * cell,
        base * (attrs[i * STRIDE] ?? 0),
        false,
      );
    }
  };

  return {
    angular: [],
    draw,
    length: dots.length,
    sample: (animation, frame, out) => {
      pickSampler(samplers, "think", animation)(frame, out);
    },
    stride: STRIDE,
  } satisfies LoaderRenderer;
};
