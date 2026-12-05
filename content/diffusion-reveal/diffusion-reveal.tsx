"use client";

import { useEffect, useReducer, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";

import { composeFrame, drawBar, drawGrain, surface } from "./dither-frame";
import { buildStages, LAST_STAGE, STAGES, stageAt } from "./dither-stages";
import type { Rgb } from "./dither-stages";

const noop = () => null;

const WIDTH = 520;
const HEIGHT = 300;
const REGENERATE_HUE_STEP = 73;
const LOOP_PAUSE_MS = 1800;
const SCALE = 2;
const INK: Rgb = [20, 13, 33];
const PAPER: Rgb = [238, 228, 250];
const DONE_COLOR = "rgb(52 211 153 / 0.85)";
const BAR_COLOR = "rgb(255 255 255 / 0.62)";
const TRACK_COLOR = "rgb(255 255 255 / 0.07)";

const paintScene = (ctx: CanvasRenderingContext2D, hueShift: number) => {
  const h = (base: number) => (base + hueShift) % 360;

  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, `oklch(0.35 0.09 ${String(h(280))})`);
  sky.addColorStop(0.55, `oklch(0.62 0.15 ${String(h(35))})`);
  sky.addColorStop(0.78, `oklch(0.5 0.12 ${String(h(25))})`);
  sky.addColorStop(1, `oklch(0.3 0.06 ${String(h(300))})`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const sun = ctx.createRadialGradient(
    WIDTH * 0.62,
    HEIGHT * 0.52,
    4,
    WIDTH * 0.62,
    HEIGHT * 0.52,
    70,
  );

  sun.addColorStop(0, "rgba(255,240,200,0.95)");
  sun.addColorStop(0.35, "rgba(255,200,120,0.55)");
  sun.addColorStop(1, "rgba(255,200,120,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const ridge = (baseY: number, amp: number, color: string, seed: number) => {
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);

    for (let x = 0; x <= WIDTH; x += 8) {
      const y =
        baseY + Math.sin(x * 0.012 + seed) * amp + Math.sin(x * 0.031 + seed * 2.7) * amp * 0.45;

      ctx.lineTo(x, y);
    }

    ctx.lineTo(WIDTH, HEIGHT);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  ridge(HEIGHT * 0.58, 18, `oklch(0.32 0.06 ${String(h(270))})`, 1.3);
  ridge(HEIGHT * 0.7, 24, `oklch(0.24 0.05 ${String(h(265))})`, 4.1);
  ridge(HEIGHT * 0.84, 16, `oklch(0.17 0.04 ${String(h(260))})`, 7.9);

  const fog = ctx.createLinearGradient(0, HEIGHT * 0.62, 0, HEIGHT * 0.8);
  fog.addColorStop(0, "rgba(255,220,190,0)");
  fog.addColorStop(0.5, "rgba(255,220,190,0.16)");
  fog.addColorStop(1, "rgba(255,220,190,0)");
  ctx.fillStyle = fog;
  ctx.fillRect(0, HEIGHT * 0.55, WIDTH, HEIGHT * 0.3);
};

export interface DiffusionRevealProps {
  duration?: number;
  grain?: number;
  hue?: number;
  loop?: boolean;
  prompt?: string;
  steps?: number;
}

interface RunState {
  elapsed: number | null;
  seed: number;
  step: number;
}

type RunAction = { type: "regenerate" } | { elapsed: number | null; step: number; type: "tick" };

const initialRun: RunState = { elapsed: null, seed: 0, step: 0 };

const runReducer = (state: RunState, action: RunAction) => {
  switch (action.type) {
    case "regenerate": {
      return { elapsed: null, seed: state.seed + 1, step: 0 };
    }

    case "tick": {
      return action.step === state.step && action.elapsed === state.elapsed
        ? state
        : { ...state, elapsed: action.elapsed, step: action.step };
    }

    default: {
      return state;
    }
  }
};

const prepare = (canvas: HTMLCanvasElement, hueShift: number) => {
  const target = surface(WIDTH, HEIGHT, SCALE, canvas);
  const scratch = surface(WIDTH, HEIGHT, SCALE);
  const full = surface(WIDTH, HEIGHT, SCALE);
  const low = surface(WIDTH, HEIGHT, 1);

  if (!target || !scratch || !full || !low) {
    return null;
  }

  paintScene(full.context, hueShift);
  paintScene(low.context, hueShift);

  const stages = buildStages(low.canvas, INK, PAPER);

  stages[LAST_STAGE] = full.canvas;

  return { scratch, stages, target };
};

/**
 * An image-gen loading moment rendered as a progressive dither: the frame blooms in as coarse
 * one-bit cells and resolves pass by pass, two-bit, its own eight colours, posterised, full, each
 * pass dissolving in down a scan line as the sampler steps.
 */
export const DiffusionReveal = ({
  duration = 6.2,
  grain = 1,
  hue = 0,
  loop = false,
  prompt = "a quiet valley at dusk, low fog, oil painting",
  steps = 30,
}: DiffusionRevealProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barRef = useRef<HTMLCanvasElement | null>(null);
  const [run, dispatch] = useReducer(runReducer, initialRun);
  const reduceMotion = useReducedMotion() ?? false;
  const { elapsed, seed, step } = run;
  const done = elapsed !== null;

  useEffect(() => {
    const canvas = canvasRef.current;
    const prepared = canvas ? prepare(canvas, hue + seed * REGENERATE_HUE_STEP) : null;

    if (!prepared) {
      return noop;
    }

    const { scratch, stages, target } = prepared;
    const start = performance.now();
    const durationMs = duration * 1000;
    let last = start;
    let q = 0;
    let reveal = reduceMotion ? 1 : 0;
    let frame = 0;
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      const t = Math.min(1, (now - start) / durationMs);
      const stepped = t >= 1 ? 1 : Math.floor(t * steps) / steps;

      last = now;
      frame += 1;
      q = reduceMotion ? stepped : q + (stepped - q) * Math.min(1, dt * 10);
      reveal = Math.min(1, reveal + dt / 0.5);
      composeFrame(target, scratch, stages, { crawling: t < 1, q, reveal });
      drawGrain(target, grain * (1 - q) ** 1.35, reduceMotion ? 1 : Math.floor(frame / 3) + 1);

      if (barRef.current) {
        drawBar(barRef.current, {
          color: t >= 1 ? DONE_COLOR : BAR_COLOR,
          crawl: reduceMotion || t >= 1 ? 0 : Math.floor((now / 1000) * 14),
          progress: t,
          track: TRACK_COLOR,
        });
      }

      dispatch({
        elapsed: t >= 1 ? (now - start) / 1000 : null,
        step: Math.min(steps, Math.max(1, Math.ceil(t * steps))),
        type: "tick",
      });

      if (t < 1 || Math.abs(1 - q) > 0.001 || reveal < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
    };
  }, [seed, reduceMotion, duration, grain, hue, steps]);

  useEffect(() => {
    if (!loop || !done) {
      return noop;
    }

    const timeout = window.setTimeout(() => {
      dispatch({ type: "regenerate" });
    }, LOOP_PAUSE_MS);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [loop, done]);

  const pass = STAGES[stageAt(step / steps)]?.label ?? "";

  return (
    <div className="w-[560px] rounded-3xl bg-[#150f22] p-5 shadow-2xl shadow-black/60 ring-1 ring-white/10 select-none">
      <div className="mb-4 flex items-center justify-between gap-3 px-1.5">
        <p className="truncate text-[12.5px] text-white/65">
          <span className="mr-1.5 text-white/30">Prompt</span>
          {prompt}
        </p>
        <button
          type="button"
          onClick={() => {
            dispatch({ type: "regenerate" });
          }}
          className="shrink-0 rounded-full bg-white/[0.07] px-3.5 py-1.5 text-[11px] font-medium text-white/70 transition-[background-color,transform] duration-150 hover:bg-white/[0.12] active:scale-[0.96]"
        >
          Regenerate
        </button>
      </div>

      <motion.div
        animate={{ scale: done ? 1 : 0.995 }}
        transition={{ damping: 24, stiffness: 300, type: "spring" }}
        className="relative overflow-hidden rounded-2xl bg-[#0d0916] ring-1 ring-white/[0.08]"
      >
        <canvas
          ref={canvasRef}
          width={WIDTH * SCALE}
          height={HEIGHT * SCALE}
          className="block aspect-[520/300] w-full"
        />
        <div className="absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] font-medium text-white/85 backdrop-blur tabular-nums">
          {done
            ? `Done in ${elapsed.toFixed(1)}s`
            : `Step ${String(step)}/${String(steps)} · ${pass}`}
        </div>
      </motion.div>

      <div className="mt-4 px-1.5 pb-1">
        <canvas ref={barRef} aria-hidden className="block h-[4px] w-full rounded-[1px]" />
        <progress className="sr-only" max={steps} value={step} aria-label="Generation progress" />
      </div>
    </div>
  );
};
