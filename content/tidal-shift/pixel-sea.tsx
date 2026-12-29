"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps, PointerEvent } from "react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { createRipples } from "./ripples";
import type { Ripples } from "./ripples";
import { DAY, moonHourAngle, moonPhase, tideHeight } from "./tide";
import type { TideStation } from "./tide";

const PLATE_WIDTH = 380;
const GRID = 20;
const SHALLOW = 0.9;
const DEEP = 0.62;
const CREST = 3;
const CHOP = 3.2;
const FOAM = 0.3;
const TICK = 1000 / 60;
const GLITCH_FROM = 1500;
const GLITCH_RANGE = 5000;
const GLITCH_BAND = 6;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const hash = (x: number, y: number, seed: number) => {
  const wave = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43_758.5453;

  return wave - Math.floor(wave);
};

/** How far down the plate the water sits, from 0 at the top edge to 1 at the bottom. */
export const seaLevel = (height: number, mean: number) =>
  SHALLOW - clamp(height / (mean * 2), 0, 1) * DEEP;

export interface PixelSeaSettings {
  /** Size of one pixel on a 380 px wide plate. */
  pixel?: number;
  /** How much of the water is inked, from 0 to 1. */
  density?: number;
  /** Share of cells that sparkle at random. */
  noise?: number;
  /** Strength of the wake behind the pointer. */
  wake?: number;
  /** Radius of the moon on a 380 px wide plate. */
  moonSize?: number;
  /** Shows the chart grid. */
  grid?: boolean;
  ink?: string;
  paper?: string;
}

interface PixelSeaProps extends PixelSeaSettings {
  elapsed: MotionValue<number>;
  start: number;
  station: TideStation;
  isStill: boolean;
  onHold: () => void;
  onScrub: (minutes: number) => void;
  onRelease: (velocity: number) => void;
}

interface Scene extends Required<Omit<PixelSeaSettings, "grid" | "wake">> {
  minutes: number;
  phase: number;
  glitch: number;
  station: TideStation;
}

const moonPainter = (scene: Scene, columns: number, rows: number) => {
  const angle = moonHourAngle(scene.minutes, scene.station.longitude);
  const lit = moonPhase(scene.minutes);
  const radius = scene.moonSize / scene.pixel;
  const centerX = columns * (0.5 + angle * 0.36);
  const centerY = rows * (0.98 - 0.64 * Math.cos(angle));
  const terminator = Math.cos(lit * Math.PI * 2);

  return (column: number, row: number) => {
    const x = column - centerX;
    const y = row - centerY;

    if (x * x + y * y >= radius * radius) {
      return null;
    }

    const edge = terminator * Math.sqrt(radius * radius - y * y);
    const isLit = lit < 0.5 ? x > edge : x < -edge;

    return !isLit || (Math.floor(column) + row) % 3 !== 0;
  };
};

const paintScene = (
  context: CanvasRenderingContext2D,
  scene: Scene,
  ripples: Ripples,
  cell: number,
) => {
  const { columns, rows } = ripples;
  const { width, height } = context.canvas;
  const level = seaLevel(tideHeight(scene.minutes, scene.station), scene.station.mean) * rows;
  const moonAt = moonPainter(scene, columns, rows);
  const drift = scene.phase + (scene.minutes / DAY) * Math.PI * 10;
  const bias = (scene.density - 0.5) * 2;
  const spark = Math.floor(scene.phase * 2.4);

  context.fillStyle = scene.paper;
  context.fillRect(0, 0, width, height);
  context.fillStyle = scene.ink;

  const isInked = (column: number, row: number) => {
    const x = column / columns;
    const y = row / rows;
    const ripple = ripples.read(column, row);
    const swell = Math.sin(x * 9 + drift) * 1.4 + Math.sin(x * 17 - drift * 0.7) * 0.8;
    const depth = row - level - swell + ripple * 2;
    const moon = moonAt(column, row);
    const band = (Math.sin(x * 10 + y * 10 + drift) + Math.cos(y * 20 - drift * 2)) / 2;
    const isSparked = hash(column, row, spark) < scene.noise;

    if (depth >= 0) {
      const isWater = depth < CREST ? ripple > -FOAM : band + bias + ripple * CHOP > 0;

      return isWater === !isSparked;
    }

    return moon ?? (isSparked || ripple < -FOAM || band > 0.86);
  };

  for (let row = 0; row < rows; row += 1) {
    const bandRow = Math.floor(row / GLITCH_BAND);
    const isTorn = scene.glitch > 0 && hash(bandRow, spark, 3) < scene.glitch;
    const shift = isTorn ? Math.round((hash(bandRow, spark, 7) - 0.5) * columns * 0.4) : 0;
    let from = -1;

    for (let column = 0; column <= columns; column += 1) {
      const source = (column + shift + columns) % columns;
      const inked = column < columns && isInked(source, row);

      if (inked && from < 0) {
        from = column;
      }

      if (!inked && from >= 0) {
        context.fillRect(from * cell, row * cell, (column - from) * cell, cell);
        from = -1;
      }
    }
  }
};

const paintGrid = (context: CanvasRenderingContext2D, ink: string, gap: number, line: number) => {
  const { width, height } = context.canvas;

  const rule = (color: string, alpha: number) => {
    context.fillStyle = color;
    context.globalAlpha = alpha;

    for (let x = 0; x < width; x += gap) {
      context.fillRect(x, 0, line, height);
    }

    for (let y = 0; y < height; y += gap) {
      context.fillRect(0, y, width, line);
    }
  };

  rule(ink, 0.17);
  rule("#000", 0.09);
  context.globalAlpha = 1;
};

export const PixelSea = ({
  elapsed,
  start,
  station,
  isStill,
  pixel = 4,
  density = 0.62,
  noise = 0.02,
  wake = 1,
  moonSize = 80,
  grid = true,
  ink = "#180085",
  paper = "#f7f7f2",
  onHold,
  onScrub,
  onRelease,
  className,
  ...props
}: PixelSeaProps & Omit<ComponentProps<"canvas">, keyof PixelSeaProps>) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ripplesRef = useRef<Ripples>(null);
  const phaseRef = useRef(0);
  const pointerRef = useRef<{ time: number; velocity: number; x: number; y: number }>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) {
      return () => null;
    }

    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let glitch = 0;
    let before = elapsed.get();
    let isDirty = true;

    const resize = new ResizeObserver(() => {
      const ratio = window.devicePixelRatio;
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      isDirty = true;
    });

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const delta = Math.min(now - last, 100);
      const minutes = elapsed.get();
      const moved = Math.abs(minutes - before);
      last = now;

      if (canvas.width === 0 || (isStill && moved === 0 && !isDirty)) {
        return;
      }

      const unit = canvas.width / PLATE_WIDTH;
      const cell = Math.max(1, Math.round(pixel * unit));
      const columns = Math.ceil(canvas.width / cell);
      const rows = Math.ceil(canvas.height / cell);
      const kept = ripplesRef.current;

      const ripples =
        kept?.columns === columns && kept.rows === rows ? kept : createRipples(columns, rows);

      ripplesRef.current = ripples;
      owed = Math.min(owed + delta, TICK * 4);

      while (owed >= TICK) {
        ripples.step();
        owed -= TICK;
      }

      if (!isStill) {
        const pace = (moved / Math.max(delta, 1)) * 1000;
        const tear = clamp((pace - GLITCH_FROM) / GLITCH_RANGE, 0, 0.5);
        glitch = Math.max(tear, glitch * 0.86 - 0.004);
        phaseRef.current += (delta / 1000) * 1.5;
      }

      before = minutes;
      isDirty = false;

      paintScene(
        context,
        {
          density,
          glitch,
          ink,
          minutes: start + minutes,
          moonSize,
          noise,
          paper,
          phase: phaseRef.current,
          pixel,
          station,
        },
        ripples,
        cell,
      );

      if (grid) {
        const cells = Math.max(1, Math.round(GRID / pixel));
        paintGrid(
          context,
          ink,
          cells * cell,
          Math.max(1, Math.round(canvas.width / canvas.clientWidth)),
        );
      }
    };

    resize.observe(canvas);
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [density, elapsed, grid, ink, isStill, moonSize, noise, paper, pixel, start, station]);

  const stir = (x: number, y: number, force: number) => {
    const canvas = canvasRef.current;
    const ripples = ripplesRef.current;

    if (canvas && ripples && !isStill) {
      const box = canvas.getBoundingClientRect();

      ripples.push(
        ((x - box.left) / box.width) * ripples.columns,
        ((y - box.top) / box.height) * ripples.rows,
        force * wake,
      );
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const { clientX: x, clientY: y, timeStamp: time } = event;
    const from = pointerRef.current ?? { time, velocity: 0, x, y };
    const distance = Math.hypot(x - from.x, y - from.y);
    const steps = Math.max(1, Math.ceil(distance / 5));

    for (let step = 1; step <= steps; step += 1) {
      const along = step / steps;

      stir(
        from.x + (x - from.x) * along,
        from.y + (y - from.y) * along,
        Math.min(0.9, distance / steps / 5),
      );
    }

    const isDragging = event.currentTarget.hasPointerCapture(event.pointerId);
    const minutes = ((x - from.x) / event.currentTarget.clientWidth) * DAY;
    const lapse = Math.max(time - from.time, 1);

    if (isDragging) {
      onScrub(minutes);
    }

    pointerRef.current = {
      time,
      velocity: from.velocity * 0.6 + (minutes / lapse) * 1000 * 0.4,
      x,
      y,
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) {
      return;
    }

    const { clientX: x, clientY: y, timeStamp: time } = event;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerRef.current = { time, velocity: 0, x, y };
    stir(x, y, 2.2);
    onHold();
  };

  const handleLostCapture = (event: PointerEvent<HTMLCanvasElement>) => {
    const last = pointerRef.current;
    const isResting = !last || event.timeStamp - last.time > 80;
    onRelease(isResting ? 0 : last.velocity);
  };

  const handlePointerLeave = () => {
    pointerRef.current = null;
  };

  return (
    <canvas
      aria-hidden
      {...props}
      ref={canvasRef}
      data-slot="tidal-shift-sea"
      className={cn(
        "block size-full cursor-grab touch-pan-y select-none active:cursor-grabbing",
        className,
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onLostPointerCapture={handleLostCapture}
      onPointerLeave={handlePointerLeave}
    />
  );
};
