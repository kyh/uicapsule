"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { cancelFrame, frame } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { createSurface, paintMark } from "./dither";
import type { DitherLook } from "./dither";
import { readCurve } from "./use-mark-motion";
import type { MarkMotion } from "./use-mark-motion";

export interface MarkCanvasProps {
  coverage?: MotionValue<number>;
  look: DitherLook;
  outline?: number;
  values: MarkMotion;
}

/** The mark on its own: a canvas that repaints only when its light, curve or box changes. */
export const MarkCanvas = ({
  coverage,
  look,
  outline = 0,
  values,
  className,
  ...props
}: MarkCanvasProps & Omit<ComponentProps<"canvas">, keyof MarkCanvasProps | "ref">) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { contrast, fill, grain, ink, paper, pattern } = look;

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = canvas ? createSurface(canvas) : null;

    if (!canvas || !surface) {
      return () => null;
    }

    const paint = () => {
      const size = canvas.clientWidth;

      if (size > 0) {
        const lit = paintMark(surface, size, Math.min(3, window.devicePixelRatio || 1), {
          contrast,
          curve: readCurve(values),
          fill,
          grain,
          ink,
          light: { x: values.lightX.get(), y: values.lightY.get() },
          outline,
          paper,
          pattern,
        });

        coverage?.set(lit);
      }
    };

    const schedule = () => {
      frame.render(paint);
    };

    const stops = Object.values(values).map((value: MotionValue<number>) =>
      value.on("change", schedule),
    );

    const observer = new ResizeObserver(schedule);

    observer.observe(canvas);
    paint();

    return () => {
      for (const stop of stops) {
        stop();
      }

      observer.disconnect();
      cancelFrame(paint);
    };
  }, [contrast, coverage, fill, grain, ink, outline, paper, pattern, values]);

  return (
    <canvas
      data-slot="dithered-mark-canvas"
      aria-hidden="true"
      {...props}
      ref={canvasRef}
      className={cn("block aspect-square w-full", className)}
    />
  );
};
