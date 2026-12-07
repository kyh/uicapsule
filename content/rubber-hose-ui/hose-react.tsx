"use client";

import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { hoseNow, isCalm, loadFace, onHoseFrame } from "./hose-core";

export const hoseVariants = cva(
  "relative inline-block max-w-full shrink-0 align-middle text-[#251d16] [-webkit-tap-highlight-color:transparent] select-none",
  {
    defaultVariants: { size: "default" },
    variants: {
      size: {
        default: "w-[300px]",
        lg: "w-[380px]",
        sm: "w-[220px]",
      },
    },
  },
);

export type HoseSize = VariantProps<typeof hoseVariants>["size"];

export const FOCUS =
  "outline-none rounded-[22px] focus-visible:outline-[3px] focus-visible:outline-dashed focus-visible:-outline-offset-[5px] focus-visible:outline-[#251d16]";

export const CANVAS = "pointer-events-none absolute inset-0 size-full";

export const BOX = "absolute top-0 left-0 origin-top-left";

const noop = () => null;

export type Draw = (g: CanvasRenderingContext2D, t: number, dt: number) => void;

export const useHoseCanvas = (width: number, height: number, draw: Draw) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const drawRef = useRef(draw);

  useLayoutEffect(() => {
    drawRef.current = draw;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");

    if (!canvas || !g) {
      return noop;
    }

    loadFace();
    let ratio = 2;
    let seen = true;
    let stop: (() => void) | null = null;

    const fit = () => {
      const s = (canvas.clientWidth || width) / width;

      if (boxRef.current) {
        boxRef.current.style.transform = s === 1 ? "" : `scale(${s})`;
      }

      ratio = Math.min(4, Math.max(2, globalThis.devicePixelRatio || 1) * Math.max(0.5, s));
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const frame = (t: number, dt: number) => {
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, height);
      g.lineJoin = "round";
      g.lineCap = "round";
      g.imageSmoothingQuality = "high";
      drawRef.current(g, t, dt);
    };

    const listen = () => {
      if (seen && !stop) {
        stop = onHoseFrame(frame);
      } else if (!seen && stop) {
        stop();
        stop = null;
      }
    };

    const sizer = new ResizeObserver(fit);

    sizer.observe(canvas);

    const seer = new IntersectionObserver(
      (entries) => {
        seen = entries.at(-1)?.isIntersecting ?? true;
        listen();
      },
      { rootMargin: "80px" },
    );

    seer.observe(canvas);
    fit();
    listen();

    return () => {
      sizer.disconnect();
      seer.disconnect();
      stop?.();
    };
  }, [width, height]);

  return { boxRef, canvasRef };
};

/**
 * Value state that follows a controlled prop when given one and keeps its own otherwise, the
 * way Base UI's own controls do.
 */
export const useControllable = <T,>(value: T | undefined, fallback: T) => {
  const [inner, setInner] = useState(fallback);

  return [value ?? inner, setInner] as const;
};

/**
 * The clock time a value last changed at, for a reaction to count its drawings from. The first
 * value, and any change under reduced motion, lands at the end state without the reaction.
 */
export const useChangedAt = <T,>(value: T) => {
  const state = useRef({ at: -99, prev: value, value });

  useLayoutEffect(() => {
    const s = state.current;

    if (!Object.is(s.value, value)) {
      s.prev = s.value;
      s.value = value;
      s.at = isCalm() ? -99 : hoseNow();
    }
  }, [value]);

  return state;
};

/**
 * Every character has a line about what just happened. `say` hands a new one to `onLine` and
 * skips repeats.
 */
export const useLine = (onLine: ((line: string) => void) | undefined) => {
  const latest = useRef(onLine);
  const said = useRef("");

  useLayoutEffect(() => {
    latest.current = onLine;
  });

  return useCallback((line: string) => {
    if (line === said.current) {
      return;
    }

    said.current = line;
    latest.current?.(line);
  }, []);
};
