"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps, KeyboardEvent } from "react";
import { Button } from "@base-ui/react/button";
import { cn } from "cn";
import { useAnimationFrame, useInView, useReducedMotion, useSpring } from "motion/react";

import { clamp, simulatedVoice } from "./presence-fields";
import type { PresenceState } from "./presence-fields";
import {
  advanceBlink,
  advanceGlance,
  advanceVoice,
  createSimulation,
  lidOpening,
  paintMatrix,
} from "./presence-simulation";
import type { Point, Simulation } from "./presence-simulation";
import { createRingSprites } from "./ring-sprites";
import type { RingSprites } from "./ring-sprites";

const GAZE_SPRING = { damping: 24, mass: 0.7, stiffness: 210 };
const ATTENTION_MS = 2600;
const FIELD_REACH = 3.2;
const FRONTS_KEPT = 4;
const STILL_PHASE = 1.05;

const KEY_STEPS = new Map([
  ["ArrowDown", { x: 0, y: 0.35 }],
  ["ArrowLeft", { x: -0.35, y: 0 }],
  ["ArrowRight", { x: 0.35, y: 0 }],
  ["ArrowUp", { x: 0, y: -0.35 }],
]);

export interface PresenceReading {
  /** Column and row the presence is looking at. */
  gaze: readonly [number, number];
  /** Smoothed voice level, 0 to 1. */
  level: number;
  /** Rings currently lit. */
  lit: number;
  /** Rings in the matrix. */
  total: number;
}

export interface PresenceMatrixProps {
  /** Let the eye blink while idle and when it is poked. */
  blink?: boolean;
  /** Color of the lit rings. */
  color?: string;
  /** Rings per row. The row count follows from the field's proportions. */
  columns?: number;
  /** Look at the pointer anywhere on the page. Off, it only glances around. */
  followPointer?: boolean;
  /** How far the figure leans toward what it looks at, 0 to 1.5. */
  gazeReach?: number;
  /** Bloom around lit rings, 0 to 1. */
  glow?: number;
  /** Live voice level from 0 to 1, for listening and speaking. Left out, speech is simulated. */
  level?: number;
  /** Seconds a state change takes to sweep across the matrix. */
  morphDuration?: number;
  /** Called when the field is pressed. */
  onPoke?: () => void;
  /** Called every drawn frame with what the matrix shows. */
  onReading?: (reading: PresenceReading) => void;
  /** Ring diameter as a fraction of the grid spacing. */
  ringSize?: number;
  /** Ring stroke as a fraction of the grid spacing. */
  ringWeight?: number;
  /** Fine horizontal scanlines over the matrix. */
  scanlines?: boolean;
  /** Pace of the choreography. */
  speed?: number;
  /** What the presence is doing. */
  state: PresenceState;
  /** Multiplier on the voice level. */
  voiceGain?: number;
}

const fitCanvas = (canvas: HTMLCanvasElement) => {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  return { height, width };
};

const cellAt = (value: number, count: number, half: number) =>
  Math.round(clamp(count / 2 + value * half, 0, count - 1));

export const PresenceMatrix = ({
  blink = true,
  className,
  color = "#ffffff",
  columns = 31,
  followPointer = true,
  gazeReach = 1,
  glow = 0.35,
  level,
  morphDuration = 0.7,
  onPoke,
  onReading,
  ringSize = 0.82,
  ringWeight = 0.18,
  scanlines = true,
  speed = 1,
  state,
  voiceGain = 1,
  ...props
}: PresenceMatrixProps &
  Omit<ComponentProps<typeof Button>, keyof PresenceMatrixProps | "children" | "ref">) => {
  const fieldRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spritesRef = useRef<{ key: string; sprites: RingSprites } | null>(null);
  const simRef = useRef<Simulation | null>(null);
  const inView = useInView(fieldRef);
  const reducedMotion = useReducedMotion() ?? false;
  const gazeX = useSpring(0, GAZE_SPRING);
  const gazeY = useSpring(0, GAZE_SPRING);

  const simulation = () => {
    simRef.current ??= createSimulation(state);

    return simRef.current;
  };

  const attend = (target: Point) => {
    const sim = simulation();

    sim.target = target;
    sim.attendedUntil = performance.now() + ATTENTION_MS;
  };

  const toField = (clientX: number, clientY: number) => {
    const box = fieldRef.current?.getBoundingClientRect();

    if (box === undefined || box.width === 0) {
      return { inside: false, x: 0, y: 0 };
    }

    const half = Math.min(box.width, box.height) / 2;
    const x = (clientX - box.left - box.width / 2) / half;
    const y = (clientY - box.top - box.height / 2) / half;

    return {
      inside: Math.abs(x) * half <= box.width / 2 && Math.abs(y) * half <= box.height / 2,
      x,
      y,
    };
  };

  useEffect(() => {
    const look = (event: PointerEvent) => {
      if (!followPointer) {
        return;
      }

      const point = toField(event.clientX, event.clientY);
      const pull = Math.max(1, Math.hypot(point.x, point.y));

      attend({ x: point.x / pull, y: point.y / pull });
      simulation().touching = point.inside ? point : null;
    };

    const release = () => {
      simulation().touching = null;
    };

    const lift = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        release();
      }
    };

    window.addEventListener("pointermove", look, { passive: true });
    window.addEventListener("pointerdown", look, { passive: true });
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", release);
    document.documentElement.addEventListener("pointerleave", release);

    return () => {
      window.removeEventListener("pointermove", look);
      window.removeEventListener("pointerdown", look);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", release);
      document.documentElement.removeEventListener("pointerleave", release);
    };
  });

  useEffect(() => {
    const sim = simulation();

    if (sim.fronts.at(-1)?.state === state) {
      return;
    }

    sim.fronts.push({ at: sim.clock, state, x: gazeX.get() * 0.4, y: gazeY.get() * 0.4 });
    sim.fronts = sim.fronts.slice(-FRONTS_KEPT);
    sim.nextGlanceAt = Math.min(sim.nextGlanceAt, sim.clock + 0.5);
  });

  const spritesFor = (cell: number) => {
    const key = [cell.toFixed(2), color, glow, ringSize, ringWeight].join("|");

    if (spritesRef.current?.key !== key) {
      spritesRef.current = {
        key,
        sprites: createRingSprites({ cell, color, glow, size: ringSize, weight: ringWeight }),
      };
    }

    return spritesRef.current.sprites;
  };

  const steer = (sim: Simulation) => {
    if (reducedMotion) {
      gazeX.jump(sim.target.x);
      gazeY.jump(sim.target.y);

      return;
    }

    if (performance.now() > sim.attendedUntil) {
      advanceGlance(sim, state);
    }

    gazeX.set(sim.target.x);
    gazeY.set(sim.target.y);
  };

  const advance = (sim: Simulation, dt: number) => {
    const talking = state === "listening" || state === "speaking";

    sim.clock += dt;
    sim.phase = reducedMotion ? STILL_PHASE : sim.phase + dt * speed;
    advanceBlink(sim);
    advanceVoice(sim, dt, talking ? clamp((level ?? simulatedVoice(sim.phase)) * voiceGain) : 0);
  };

  useAnimationFrame((_, delta) => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!inView || !canvas || !context || canvas.clientWidth === 0) {
      return;
    }

    const sim = simulation();
    const dt = clamp(delta / 1000, 0, 0.05);

    steer(sim);
    advance(sim, dt);

    const { height, width } = fitCanvas(canvas);

    const { lit, rows } = paintMatrix({
      columns,
      context,
      dt,
      frame: {
        gazeX: gazeX.get() * gazeReach,
        gazeY: gazeY.get() * gazeReach,
        history: sim.history,
        historyHead: sim.historyHead,
        lid: blink && !reducedMotion ? lidOpening(sim.clock - sim.blinkAt) : 1,
        phase: sim.phase,
      },
      frontSpeed: reducedMotion ? Number.POSITIVE_INFINITY : FIELD_REACH / morphDuration,
      height,
      settled: reducedMotion,
      sim,
      sprites: spritesFor(width / columns),
      width,
    });

    const half = Math.min(columns, rows) / 2;

    onReading?.({
      gaze: [cellAt(gazeX.get(), columns, half), cellAt(gazeY.get(), rows, half)],
      level: sim.level,
      lit,
      total: columns * rows,
    });
  });

  const poke = (point: Point) => {
    const sim = simulation();

    sim.ripple = { at: sim.clock, x: point.x, y: point.y };
    sim.blinkAt = sim.clock + 0.04;
    onPoke?.();
  };

  const steerWithKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = KEY_STEPS.get(event.key);

    if (step === undefined) {
      return;
    }

    event.preventDefault();

    const { target } = simulation();

    attend({ x: clamp(target.x + step.x, -1, 1), y: clamp(target.y + step.y, -1, 1) });
  };

  return (
    <Button
      data-slot="dot-matrix-presence-field"
      {...props}
      ref={fieldRef}
      onClick={(event) => {
        props.onClick?.(event);
        poke(event.detail === 0 ? { x: 0, y: 0 } : toField(event.clientX, event.clientY));
      }}
      onKeyDown={(event) => {
        props.onKeyDown?.(event);
        steerWithKeys(event);
      }}
      className={cn(
        "relative block aspect-31/25 w-full cursor-crosshair overflow-hidden border border-[#1a1a1a] bg-black outline-0 outline-offset-4 outline-white/80 focus-visible:outline-2 max-sm:aspect-4/5",
        className,
      )}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      {scanlines && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(transparent_50%,rgb(0_0_0/0.22)_50%)] bg-size-[100%_4px]"
        />
      )}
    </Button>
  );
};
