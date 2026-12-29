"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { ComponentProps, RefObject } from "react";
import { useReducedMotion } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { clamp, leanOf, rankAt } from "./dither";

const GRAINS = 8192;
const STATIC_FPS = 14;
const HUSH = 2;

export interface WaveStyle {
  /** Height of the swing, 1 being the original. */
  amplitude?: number;
  /** Side of one square, in pixels. */
  cell?: number;
  /** How much the edges sparkle at rest. */
  grain?: number;
  /** Hex color of the squares. */
  ink?: string;
  /** Radius around the pointer that the signal clears up in, in pixels. */
  lens?: number;
  speed?: number;
  /** Soft half-width of the wave at rest, in squares. */
  spread?: number;
  /** Pixels from crest to crest. */
  wavelength?: number;
}

export interface HalftoneWaveProps extends WaveStyle {
  /** 0 is a clean ribbon, 0.4 the resting halftone, 1 is static. */
  noise: MotionValue<number>;
  /** Uncovers the wave from the middle outwards, 0 to 1. */
  reveal?: MotionValue<number>;
  /** Pixels the wave has been pulled sideways. */
  shift?: MotionValue<number>;
  /** Element whose pointer drives the lens and whose `[data-quiet]` text stays free of squares.
   * An ancestor marked `data-quiet-page` widens that to its own text. */
  surface: RefObject<HTMLElement | null>;
}

interface Field {
  cell: number;
  cols: number;
  grains: Float32Array;
  image: ImageData;
  quiet: Float32Array;
  rows: number;
  small: HTMLCanvasElement;
  tile: CanvasPattern | null;
  unit: number;
}

const channelsOf = (ink: string) => {
  const long = ink.length === 4 ? ink.replaceAll(/[\da-f]/giu, "$&$&") : ink;
  const value = Number.parseInt(long.slice(1, 7), 16);

  return [Math.floor(value / 65_536) % 256, Math.floor(value / 256) % 256, value % 256] as const;
};

const grainField = () => {
  const grains = new Float32Array(GRAINS);

  for (const index of grains.keys()) {
    grains[index] = Math.random() - 0.5;
  }

  return grains;
};

const gapTile = (context: CanvasRenderingContext2D, unit: number, gap: number) => {
  const tile = document.createElement("canvas");
  tile.width = unit;
  tile.height = unit;
  const brush = tile.getContext("2d");
  brush?.fillRect(unit - gap, 0, gap, unit);
  brush?.fillRect(0, unit - gap, unit, gap);

  return context.createPattern(tile, "repeat");
};

const quietBoxes = (element: HTMLElement) => {
  if (element.dataset.quiet === "box") {
    return [element.getBoundingClientRect()];
  }

  const range = document.createRange();
  range.selectNodeContents(element);

  return [...range.getClientRects()];
};

const quietCells = (
  surface: HTMLElement,
  canvas: HTMLCanvasElement,
  { cell, cols, rows }: Pick<Field, "cell" | "cols" | "rows">,
) => {
  const quiet = new Float32Array(cols * rows);
  const origin = canvas.getBoundingClientRect();
  const page = surface.closest("[data-quiet-page]") ?? surface;

  for (const box of [...page.querySelectorAll<HTMLElement>("[data-quiet]")].flatMap(quietBoxes)) {
    const left = (box.left - origin.left - 4) / cell;
    const right = (box.right - origin.left + 4) / cell;
    const top = (box.top - origin.top) / cell;
    const bottom = (box.bottom - origin.top) / cell;

    for (let y = Math.max(0, Math.floor(top - HUSH)); y < Math.min(rows, bottom + HUSH); y += 1) {
      for (let x = Math.max(0, Math.floor(left - HUSH)); x < Math.min(cols, right + HUSH); x += 1) {
        const off = Math.max(left - x - 1, x - right, top - y - 1, y - bottom, 0);
        const at = y * cols + x;
        quiet[at] = Math.max(quiet[at] ?? 0, 1 - off / HUSH);
      }
    }
  }

  return quiet;
};

const makeField = (canvas: HTMLCanvasElement, surface: HTMLElement, wanted: number) => {
  const context = canvas.getContext("2d");
  const small = document.createElement("canvas");
  const pixels = small.getContext("2d");
  const ratio = clamp(window.devicePixelRatio, 1, 2);
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);

  if (!context || !pixels || width === 0 || height === 0) {
    return null;
  }

  const unit = Math.max(2, Math.round(wanted * ratio));
  const cell = unit / ratio;
  const cols = Math.ceil(width / unit);
  const rows = Math.ceil(height / unit);
  canvas.width = width;
  canvas.height = height;
  small.width = cols;
  small.height = rows;

  return {
    cell,
    cols,
    grains: grainField(),
    image: pixels.createImageData(cols, rows),
    quiet: quietCells(surface, canvas, { cell, cols, rows }),
    rows,
    small,
    tile: gapTile(context, unit, Math.max(1, Math.round(ratio))),
    unit,
  } satisfies Field;
};

const wildAt = (step: number) => {
  const wild = Math.sin(step * 127.1 + 11.7) * 43_758.5453;

  return wild - Math.floor(wild) - 0.5;
};

const smoothNoise = (value: number) => {
  const whole = Math.floor(value);
  const part = value - whole;
  const ease = part * part * (3 - 2 * part);

  return wildAt(whole) * (1 - ease) + wildAt(whole + 1) * ease;
};

interface Moment {
  channels: readonly [red: number, green: number, blue: number];
  flicker: number;
  noise: number;
  pointer: { reach: number; x: number; y: number };
  reveal: number;
  shift: number;
  time: number;
}

type Swell = Required<Pick<WaveStyle, "amplitude" | "grain" | "lens" | "spread" | "wavelength">>;

const paintField = (field: Field, moment: Moment, swell: Swell) => {
  const { cell, cols, grains, image, quiet, rows } = field;
  const { channels, flicker, pointer, time } = moment;
  const [red, green, blue] = channels;
  const { data } = image;
  const middle = { x: cols / 2, y: rows / 2 };
  const swing = (rows / 4) * swell.amplitude;
  const pitch = (Math.PI * 2 * cell) / swell.wavelength;
  const lens = Math.max(1, swell.lens / cell);
  const edge = Math.hypot(middle.x, middle.y) + 6;
  const open = moment.reveal * edge;
  const { clean, dirty } = leanOf(moment.noise);
  const scan = Math.floor(flicker * 7919);

  data.fill(0);

  for (let x = 0; x < cols; x += 1) {
    const along = x - moment.shift / cell;
    const tear = dirty * dirty * smoothNoise(x * 0.11 + Math.floor(time * 9) * 3.7) * rows * 0.8;

    const pure =
      Math.sin(along * pitch + time) * swing +
      Math.cos(along * pitch * 0.5 - time) * swing * 0.5 * (1 - clean * 0.75);

    for (let y = 0; y < rows; y += 1) {
      const index = y * cols + x;

      const near =
        pointer.reach > 0.01
          ? pointer.reach *
            clamp(1.25 - Math.hypot(x - pointer.x / cell, y - pointer.y / cell) / lens, 0, 1)
          : 0;

      const wild = dirty * (1 - near);
      const calm = Math.max(clean, near * 0.85);
      const half = swell.spread * (1 - calm * 0.72) + wild * 9;
      const off = Math.abs(y - (middle.y + pure + tear * (1 - near)));
      const speck = grains[(index * 31 + scan) % GRAINS] ?? 0;
      const body = Math.max(0, 1 - off / half) * (1 + calm * 2.4) * (1 - wild * 0.45);

      const light = body + speck * swell.grain * (1 - calm) + wild * wild * (0.2 + speck * 1.5);

      const hushed = light * (1 - (quiet[index] ?? 0)) + rankAt(x, y) / 16 - 0.5;
      const shown = moment.reveal >= 1 || Math.hypot(x - middle.x, y - middle.y) + speck * 9 < open;

      if (hushed > 0.5 && shown) {
        const at = index * 4;
        data[at] = red;
        data[at + 1] = green;
        data[at + 2] = blue;
        data[at + 3] = 255;
      }
    }
  }
};

const showField = (canvas: HTMLCanvasElement, field: Field) => {
  const context = canvas.getContext("2d");
  field.small.getContext("2d")?.putImageData(field.image, 0, 0);

  if (context) {
    context.globalCompositeOperation = "copy";
    context.imageSmoothingEnabled = false;
    context.drawImage(field.small, 0, 0, field.cols * field.unit, field.rows * field.unit);

    if (field.tile) {
      context.globalCompositeOperation = "destination-out";
      context.fillStyle = field.tile;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
};

export const HalftoneWave = ({
  amplitude = 1,
  cell = 6,
  grain = 0.1,
  ink = "#eeeeee",
  lens = 150,
  noise,
  reveal,
  shift,
  speed = 1,
  spread = 15,
  surface,
  wavelength = 754,
  className,
  ...props
}: HalftoneWaveProps & Omit<ComponentProps<"canvas">, "children" | keyof HalftoneWaveProps>) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const field = useRef<Field | null>(null);
  const clock = useRef({ drawn: "", flicker: 0, time: 0 });
  const pointer = useRef({ over: false, reach: 0, x: 0, y: 0 });
  const still = useReducedMotion() ?? false;

  const measure = useEffectEvent((side: number) => {
    const canvas = ref.current;

    if (canvas && surface.current) {
      field.current = makeField(canvas, surface.current, side);
      clock.current.drawn = "";
    }
  });

  const momentAt = (seconds: number) => {
    const now = clock.current;
    const spot = pointer.current;
    const flow = still ? 0 : seconds;
    now.time += flow * 1.2 * speed;
    now.flicker += flow * STATIC_FPS;
    spot.reach += ((spot.over ? 1 : 0) - spot.reach) * (still ? 1 : 1 - Math.exp(-seconds * 9));

    return {
      channels: channelsOf(ink),
      flicker: Math.floor(now.flicker),
      noise: noise.get(),
      pointer: spot,
      reveal: reveal?.get() ?? 1,
      shift: shift?.get() ?? 0,
      time: now.time,
    } satisfies Moment;
  };

  const draw = useEffectEvent((seconds: number) => {
    const canvas = ref.current;

    if (canvas && field.current) {
      const moment = momentAt(seconds);
      const swell = { amplitude, grain, lens, spread, wavelength };
      const { over, reach, x, y } = moment.pointer;

      const state =
        moment.reveal > 0
          ? JSON.stringify([{ ...moment, pointer: [over, reach.toFixed(2), x, y] }, swell])
          : "shut";

      if (state !== clock.current.drawn) {
        paintField(field.current, moment, swell);
        showField(canvas, field.current);
        clock.current.drawn = state;
      }
    }
  });

  const resize = useEffectEvent(() => {
    measure(cell);
    draw(0);
  });

  useEffect(() => {
    measure(cell);
  }, [cell]);

  useEffect(() => {
    const canvas = ref.current;
    const area = surface.current;

    if (!canvas || !area) {
      return () => null;
    }

    const loop = { frame: 0, last: 0, visible: true };

    const run = (now: number) => {
      const seconds = loop.last === 0 ? 1 / 60 : (now - loop.last) / 1000;
      loop.last = now;
      draw(Math.min(0.05, seconds));
      loop.frame = requestAnimationFrame(run);
    };

    const sync = () => {
      cancelAnimationFrame(loop.frame);
      loop.last = 0;

      if (loop.visible && !document.hidden) {
        loop.frame = requestAnimationFrame(run);
      }
    };

    const hover = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const spot = pointer.current;
      spot.over = event.pointerType === "mouse";
      spot.x = event.clientX - box.left;
      spot.y = event.clientY - box.top;
    };

    const leave = () => {
      pointer.current.over = false;
    };

    const sizes = new ResizeObserver(() => {
      resize();
    });

    const views = new IntersectionObserver(([entry]) => {
      loop.visible = entry?.isIntersecting ?? true;
      sync();
    });

    sizes.observe(canvas);

    for (const element of area.querySelectorAll("[data-quiet]")) {
      sizes.observe(element.parentElement ?? element);
    }

    views.observe(canvas);
    area.addEventListener("pointermove", hover);
    area.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelAnimationFrame(loop.frame);
      sizes.disconnect();
      views.disconnect();
      area.removeEventListener("pointermove", hover);
      area.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [surface]);

  return (
    <canvas
      data-slot="halftone-wave"
      className={cn("pointer-events-none absolute inset-0 size-full opacity-80", className)}
      {...props}
      ref={ref}
      aria-hidden="true"
    />
  );
};
