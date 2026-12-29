"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { motion, useReducedMotion, useTransform } from "motion/react";
import type { DeskOutput } from "./desk-output";

const noop = () => null;

const LINES = 5;
const SEGMENTS = 64;

const drawWaves = (
  context: CanvasRenderingContext2D,
  output: DeskOutput,
  time: number,
  accent: string,
) => {
  const { height, width } = context.canvas;
  const live = output.master.get() * output.blackout.get();
  const frequency = 1.5 + (output.pan.get() - 0.5) * 3;
  const swell = (0.28 + output.fx.get() * 0.75) * live;
  const spread = 0.2 + (output.zoom.get() - 0.5) * 0.22;
  const lift = (output.tilt.get() - 0.5) * 0.8;
  const unit = height / 3.64;
  context.clearRect(0, 0, width, height);
  context.lineWidth = Math.max(1, height / 130);
  context.globalAlpha = 0.85;

  for (let line = 0; line < LINES; line += 1) {
    context.strokeStyle = line % 2 === 0 ? accent : "#fff";
    context.beginPath();

    for (let step = 0; step < SEGMENTS; step += 1) {
      const along = step / (SEGMENTS - 1);
      const x = along * 6 - 3;

      const wave =
        Math.sin(x * frequency + time + line * 0.5) * swell +
        Math.sin(x * 3 + time * 1.5) * 0.1 * live;

      const y = wave + (line - (LINES - 1) / 2) * spread + lift;
      context.lineTo(along * width, height / 2 - y * unit);
    }

    context.stroke();
  }
};

interface DeskScreenProps {
  accent: string;
  fading: string;
  name: string;
  note: string;
  output: DeskOutput;
}

export const DeskScreen = ({
  accent,
  className,
  fading,
  name,
  note,
  output,
  ...props
}: DeskScreenProps & Omit<ComponentProps<"div">, keyof DeskScreenProps>) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion() ?? false;

  const progress = useTransform(output.fade, (at) =>
    at >= 1 ? "SYNC: INT" : `FADE: ${String(Math.floor(at * 100)).padStart(2, "0")}%`,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!canvas || !context) {
      return noop;
    }

    let frame = 0;
    let previous = 0;
    let time = 0.6;

    const tick = (now: number) => {
      const seconds = previous ? Math.min((now - previous) / 1000, 0.1) : 0;
      previous = now;
      time += still ? 0 : seconds * (0.5 + output.rate.get() * 6);
      drawWaves(context, output, time, accent);
      frame = requestAnimationFrame(tick);
    };

    const refresh = () => {
      cancelAnimationFrame(frame);
      previous = 0;

      if (document.visibilityState === "visible") {
        frame = requestAnimationFrame(tick);
      }
    };

    const sizes = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
    });

    sizes.observe(canvas);
    document.addEventListener("visibilitychange", refresh);
    refresh();

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [accent, output, still]);

  return (
    <div
      data-slot="desk-screen"
      className={cn(
        "relative flex flex-col justify-between overflow-hidden rounded-xs border-4 border-black bg-[#080808] px-3 py-2 font-[Courier_New,Courier,monospace] text-[10px] text-white shadow-[inset_0_0_20px_rgb(255_255_255/0.05)]",
        className,
      )}
      {...props}
    >
      <canvas aria-hidden="true" className="absolute inset-0 size-full" ref={canvasRef} />
      <div className="relative flex justify-between gap-2">
        <h1 className="truncate">{name}</h1>
        <output className="shrink-0">{note}</output>
      </div>
      <div className="relative flex justify-between gap-2">
        <span className="truncate uppercase">{fading}</span>
        <motion.span className="shrink-0 tabular-nums">{progress}</motion.span>
      </div>
    </div>
  );
};
