import type { LoaderPaint, LoaderRenderer, RendererOptions, Sampler } from "../loader-core";
import { fillDot } from "../loader-core";
import { clamp, frac, lerp } from "../loader-math";

const STRIDE = 3;

type Key = readonly [at: number, scale: number, alpha: number, dy: number];

const KEYFRAMES = {
  beat: [
    [0, 0.7, 0.3, 0],
    [0.15, 1, 1, 0],
    [0.3, 0.85, 0.5, 0],
    [0.45, 1, 1, 0],
    [0.6, 0.7, 0.3, 0],
    [1, 0.7, 0.3, 0],
  ],
  chase: [
    [0, 1, 0.1, 0],
    [0.5, 1, 1, 0],
    [1, 1, 0.1, 0],
  ],
  crosshair: [
    [0, 1, 0.2, 0],
    [0.5, 1, 1, 0],
    [1, 1, 0.2, 0],
  ],
  rain: [
    [0, 1, 0, -1],
    [0.5, 1, 1, 0],
    [1, 1, 0, 1],
  ],
  scale: [
    [0, 0.5, 0.2, 0],
    [0.5, 1, 1, 0],
    [1, 0.5, 0.2, 0],
  ],
} satisfies Record<string, readonly Key[]>;

type KeyframeName = keyof typeof KEYFRAMES;

const evaluate = (keys: readonly Key[], phase: number) => {
  let prev = keys[0] ?? [0, 1, 1, 0];

  for (const key of keys) {
    if (phase <= key[0]) {
      const span = key[0] - prev[0];
      const amount = span <= 0 ? 1 : (phase - prev[0]) / span;

      return [
        lerp(prev[1], key[1], amount),
        lerp(prev[2], key[2], amount),
        lerp(prev[3], key[3], amount),
      ] as const;
    }

    prev = key;
  }

  return [prev[1], prev[2], prev[3]] as const;
};

type CellFn<T> = (x: number, y: number, g: number) => T;

interface PixelVariant {
  keyframe: KeyframeName;
  duration: number;
  delay: CellFn<number>;
  mask?: CellFn<boolean>;
}

const edgeMask: CellFn<boolean> = (x, y, g) => x === 0 || y === 0 || x === g - 1 || y === g - 1;

const starMask: CellFn<boolean> = (x, y, g) => {
  const c = Math.floor(g / 2);
  const corner = (x === 0 || x === g - 1) && (y === 0 || y === g - 1);

  return (x === c || y === c || Math.abs(x - c) === Math.abs(y - c)) && !corner;
};

const saltireMask: CellFn<boolean> = (x, y, g) => {
  const c = Math.floor(g / 2);

  return Math.abs(x - c) === Math.abs(y - c);
};

const crosshairMask: CellFn<boolean> = (x, y, g) => {
  const c = Math.floor(g / 2);

  return x === c || y === c;
};

const heartMask: CellFn<boolean> = (x, y, g) => {
  const c = (g - 1) / 2;
  const nx = (x - c) / (g * 0.48);
  const ny = (c - y) / (g * 0.34) + 0.05;

  return (nx * nx + ny * ny - 1) ** 3 - nx * nx * ny ** 3 <= 0;
};

const fromCenter = (x: number, y: number, g: number) => {
  const c = (g - 1) / 2;

  return {
    angle: (Math.atan2(y - c, x - c) + Math.PI) / (2 * Math.PI),
    dist: Math.hypot(x - c, y - c),
  };
};

const chaseDelay: CellFn<number> = (x, y, g) => {
  const last = g - 1;

  if (last === 0) {
    return 0;
  }

  let order = 3 * last + (last - y);

  if (y === 0) {
    order = x;
  } else if (x === last) {
    order = last + y;
  } else if (y === last) {
    order = 2 * last + (last - x);
  }

  return (order / (4 * last)) * 0.8;
};

const ringDelay: CellFn<number> = (x, y, g) => {
  const c = Math.floor(g / 2);

  return Math.max(Math.abs(x - c), Math.abs(y - c)) * 0.12;
};

export const pixelAnimations = [
  "default",
  "wave",
  "cascade",
  "spiral",
  "vortex",
  "chase",
  "frame",
  "rain",
  "scan",
  "ripple",
  "diamond",
  "star",
  "saltire",
  "crosshair",
  "corners",
  "checker",
  "snake",
  "radar",
  "pulse",
  "heart",
] as const;

type PixelAnimation = (typeof pixelAnimations)[number];

const VARIANTS: Record<PixelAnimation, PixelVariant> = {
  cascade: { delay: (_x, y) => 0.12 * y, duration: 1, keyframe: "scale" },
  chase: { delay: chaseDelay, duration: 0.8, keyframe: "chase", mask: edgeMask },
  checker: { delay: (x, y) => ((x + y) % 2) * 0.5, duration: 1, keyframe: "scale" },
  corners: {
    delay: (x, y, g) => Math.hypot(Math.min(x, g - 1 - x), Math.min(y, g - 1 - y)) * 0.15,
    duration: 1,
    keyframe: "scale",
  },
  crosshair: {
    delay: (x, y, g) => {
      const c = Math.floor(g / 2);

      return (y === c ? Math.abs(x - c) : Math.abs(y - c)) * 0.1;
    },
    duration: 0.6,
    keyframe: "crosshair",
    mask: crosshairMask,
  },
  default: { delay: (x, y) => 0.05 * (x + y), duration: 1, keyframe: "scale" },
  diamond: {
    delay: (x, y, g) => (Math.abs(x - (g - 1) / 2) + Math.abs(y - (g - 1) / 2)) * 0.12,
    duration: 1,
    keyframe: "scale",
  },
  frame: { delay: () => 0, duration: 1, keyframe: "chase", mask: edgeMask },
  heart: { delay: () => 0, duration: 1.2, keyframe: "beat", mask: heartMask },
  pulse: { delay: () => 0, duration: 1, keyframe: "scale" },
  radar: {
    delay: (x, y, g) => fromCenter(x, y, g).angle * 1.2,
    duration: 1.2,
    keyframe: "chase",
  },
  rain: { delay: (x, y) => y * 0.1 + x * 0.05, duration: 0.8, keyframe: "rain" },
  ripple: { delay: (x, y, g) => fromCenter(x, y, g).dist * 0.18, duration: 1, keyframe: "scale" },
  saltire: { delay: ringDelay, duration: 1, keyframe: "scale", mask: saltireMask },
  scan: { delay: (_x, y) => y * 0.15, duration: 1.2, keyframe: "chase" },
  snake: {
    delay: (x, y, g) => (y * g + (y % 2 === 0 ? x : g - 1 - x)) * 0.05,
    duration: 1.5,
    keyframe: "scale",
  },
  spiral: {
    delay: (x, y, g) => {
      const { angle, dist } = fromCenter(x, y, g);

      return dist * 0.15 + angle * 0.3;
    },
    duration: 1,
    keyframe: "scale",
  },
  star: { delay: ringDelay, duration: 1, keyframe: "scale", mask: starMask },
  vortex: {
    delay: (x, y, g) => {
      const { angle, dist } = fromCenter(x, y, g);

      return angle * 1.2 + dist * 0.1;
    },
    duration: 1.2,
    keyframe: "chase",
  },
  wave: { delay: (x) => 0.1 * x, duration: 1, keyframe: "scale" },
};

export const createPixel = ({ dot, gridSize }: RendererOptions) => {
  const g = Math.max(2, Math.round(gridSize));

  const samplerFor = (variant: PixelVariant) => {
    const sampler: Sampler = ({ t }, out) => {
      const keys = KEYFRAMES[variant.keyframe];

      for (let y = 0; y < g; y += 1) {
        for (let x = 0; x < g; x += 1) {
          const o = (y * g + x) * STRIDE;
          const visible = variant.mask?.(x, y, g) ?? true;

          const [scale, alpha, dy] = evaluate(
            keys,
            frac((t - variant.delay(x, y, g)) / variant.duration),
          );

          out[o] = scale;
          out[o + 1] = visible ? alpha : 0;
          out[o + 2] = dy;
        }
      }
    };

    return sampler;
  };

  const draw = ({ ctx, size }: LoaderPaint, attrs: Float32Array) => {
    const cell = (size * 0.66) / g;
    const left = (size - cell * g) / 2;

    for (let y = 0; y < g; y += 1) {
      for (let x = 0; x < g; x += 1) {
        const o = (y * g + x) * STRIDE;
        ctx.globalAlpha = clamp(attrs[o + 1] ?? 0);
        fillDot(
          ctx,
          left + (x + 0.5) * cell,
          left + (y + 0.5 + (attrs[o + 2] ?? 0)) * cell,
          (cell / 2) * (attrs[o] ?? 1),
          dot === "square",
        );
      }
    }
  };

  return {
    angular: [],
    draw,
    length: g * g,
    sample: (animation, frame, out) => {
      const name = pixelAnimations.find((entry) => entry === animation) ?? "default";
      samplerFor(VARIANTS[name])(frame, out);
    },
    stride: STRIDE,
  } satisfies LoaderRenderer;
};
