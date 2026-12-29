"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { useAnimationFrame, useReducedMotion } from "motion/react";
import { cn } from "cn";

import { createHalftone, drawHalftone, fitHalftone, press, relax } from "./halftone";
import type { Cell, Halftone, HalftoneLook } from "./halftone";

export interface HalftoneCanvasProps {
  /** Wanders over the dots on its own while nobody points at them. */
  ghost?: () => boolean;
  look: HalftoneLook;
  onCell?: (cell: Cell | null) => void;
  /** How fast the ink field drifts; 0 holds it still. */
  speed?: number;
  /** Skips drawing while it returns false. */
  visible?: () => boolean;
}

/** A field of printed dots that drifts, swells under the pointer and slowly lets go. */
export const HalftoneCanvas = ({
  ghost,
  look,
  onCell,
  speed = 1,
  visible,
  className,
  ...props
}: HalftoneCanvasProps & Omit<ComponentProps<"canvas">, keyof HalftoneCanvasProps | "ref">) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const halftoneRef = useRef<Halftone | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const clock = useRef({ dirty: true, ghost: 0, printed: "", time: 0 });
  const reduceMotion = useReducedMotion() === true;
  const { density, ink, paper, swell } = look;

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return () => null;
    }

    halftoneRef.current = createHalftone(canvas);

    const fit = () => {
      const ratio = Math.min(3, window.devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);

      if (width > 0 && height > 0 && (canvas.width !== width || canvas.height !== height)) {
        canvas.width = width;
        canvas.height = height;
      }

      clock.current.dirty = true;
    };

    const observer = new ResizeObserver(fit);

    observer.observe(canvas);
    fit();

    return () => {
      observer.disconnect();
      halftoneRef.current = null;
    };
  }, []);

  useAnimationFrame((_, delta) => {
    const halftone = halftoneRef.current;
    const canvas = canvasRef.current;
    const state = clock.current;

    if (!halftone || !canvas || canvas.height === 0 || visible?.() === false) {
      return;
    }

    const seconds = Math.min(delta, 50) / 1000;
    const drift = reduceMotion ? 0 : speed;

    const print = [density, ink, paper, swell].join(" ");

    fitHalftone(halftone, density, canvas.width / canvas.height);

    const live = relax(halftone, seconds);

    if (pointer.current) {
      press(halftone, pointer.current.x, pointer.current.y);
    } else if (!reduceMotion && ghost?.() === true) {
      state.ghost += seconds;
      press(
        halftone,
        halftone.columns * (0.5 + 0.36 * Math.sin(state.ghost * 1.5)),
        halftone.rows * (0.5 + 0.34 * Math.sin(state.ghost * 2.3 + 0.9)),
      );
    }

    if (drift > 0 || live || pointer.current || state.dirty || state.printed !== print) {
      state.time += seconds * drift * 0.4;
      state.dirty = false;
      state.printed = print;
      drawHalftone(halftone, { density, ink, paper, swell }, state.time);
    }
  });

  return (
    <canvas
      data-slot="dither-book-halftone"
      aria-hidden="true"
      {...props}
      ref={canvasRef}
      className={cn("block size-full", className)}
      onPointerMove={(event) => {
        const { clientHeight } = event.currentTarget;
        const { offsetX, offsetY } = event.nativeEvent;
        const cell = clientHeight / density;

        pointer.current = { x: offsetX / cell, y: offsetY / cell };
        onCell?.({
          column: Math.max(0, Math.floor(offsetX / cell)),
          row: Math.max(0, Math.floor(offsetY / cell)),
        });
      }}
      onPointerLeave={() => {
        pointer.current = null;
        onCell?.(null);
      }}
    />
  );
};
