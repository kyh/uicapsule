"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentProps } from "react";

import { cn } from "cn";

import { createArcRings } from "./families/arc-rings";
import { createBarRing, createWaveBars } from "./families/bars";
import { createCube } from "./families/cube";
import { createGlobe } from "./families/globe";
import { createGrid } from "./families/grid";
import { createNoiseRings } from "./families/noise-rings";
import { createPixel } from "./families/pixel";
import type { LoaderRenderer, RendererOptions } from "./loader-core";
import { loaderFamilies } from "./loader-catalog";
import type { LoaderFamilyId } from "./loader-catalog";
import { easeInOut, lerp, lerpAngle, simulatedLevel, simulatedProgress } from "./loader-math";

const BLEND_MS = 520;

const noop = () => null;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const subscribeToReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);

  return () => {
    query.removeEventListener("change", onChange);
  };
};

const usePrefersReducedMotion = () =>
  useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );

type Tick = (now: number) => void;

const ticks = new Set<Tick>();
let frameId = 0;

const loop = (now: number) => {
  for (const tick of ticks) {
    tick(now);
  }

  frameId = ticks.size > 0 ? requestAnimationFrame(loop) : 0;
};

const subscribeTick = (tick: Tick) => {
  ticks.add(tick);

  if (frameId === 0) {
    frameId = requestAnimationFrame(loop);
  }

  return () => {
    ticks.delete(tick);
  };
};

const createRenderer = (family: LoaderFamilyId, options: RendererOptions) => {
  switch (family) {
    case "globe": {
      return createGlobe();
    }

    case "cube": {
      return createCube();
    }

    case "square": {
      return createGrid("square");
    }

    case "circle": {
      return createGrid("circle");
    }

    case "noise": {
      return createNoiseRings();
    }

    case "arc": {
      return createArcRings();
    }

    case "bar": {
      return createBarRing();
    }

    case "wave": {
      return createWaveBars();
    }

    case "pixel": {
      return createPixel(options);
    }

    default: {
      return createGlobe();
    }
  }
};

const parseRgb = (value: string) => {
  const parts = value.match(/[\d.]+/gu)?.map(Number) ?? [];

  return { b: parts[2] ?? 0, g: parts[1] ?? 0, r: parts[0] ?? 0 };
};

const rotateHue = (rgb: string, degrees: number) => {
  const { r, g, b } = parseRgb(rgb);
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const light = (max + min) / 2;
  const delta = max - min;
  const sat = delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1));
  let hue = 0;

  if (delta !== 0) {
    if (max === r / 255) {
      hue = 60 * (((g - b) / 255 / delta) % 6);
    } else if (max === g / 255) {
      hue = 60 * ((b - r) / 255 / delta + 2);
    } else {
      hue = 60 * ((r - g) / 255 / delta + 4);
    }
  }

  const rainbowSat = Math.max(sat, 0.85);
  const rainbowLight = Math.min(Math.max(light, 0.45), 0.65);

  return `hsl(${(hue + degrees) % 360} ${rainbowSat * 100}% ${rainbowLight * 100}%)`;
};

const familyOf = (id: LoaderFamilyId) => loaderFamilies.find((family) => family.id === id);

type LoaderProps = Omit<ComponentProps<"output">, "children"> & {
  /** Which family of loader to draw. */
  family?: LoaderFamilyId;
  /** Which state of the family runs. Changing it blends from the old motion to the new one. */
  animation?: string;
  /** Pace multiplier: 2 is twice as fast. */
  speed?: number;
  /** Coast to a stop on the current frame without unmounting. */
  paused?: boolean;
  /** 0–1 for the progress states (transfer, upload). Left out, a progress loop is simulated. */
  progress?: number;
  /** 0–1 input level for the voice state. Left out, speech is simulated. */
  level?: number;
  /** Soft glow around every mark, 0–1. */
  glow?: number;
  /** Cycle the hue for a rainbow effect. */
  rainbow?: boolean;
  /** Pixel family: square or round dots. */
  dot?: RendererOptions["dot"];
  /** Pixel family: dots per row. */
  gridSize?: number;
};

interface Blend {
  from: string | null;
  start: number;
}

export const Loader = ({
  family = "globe",
  animation,
  className,
  speed = 1,
  paused = false,
  progress,
  level,
  glow = 0,
  rainbow = false,
  dot = "square",
  gridSize = 5,
  ...props
}: LoaderProps) => {
  const reducedMotion = usePrefersReducedMotion();
  const wrapperRef = useRef<HTMLOutputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    const wrapper = wrapperRef.current;

    if (wrapper === null) {
      return noop;
    }

    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;

      if (box !== undefined) {
        setSize(Math.round(Math.min(box.width, box.height)));
      }
    });

    observer.observe(wrapper);

    return () => {
      observer.disconnect();
    };
  }, []);

  const renderer = useMemo<LoaderRenderer>(
    () => createRenderer(family, { dot, gridSize }),
    [family, dot, gridSize],
  );

  const state = animation ?? familyOf(family)?.animations[0]?.id ?? "think";
  const live = useRef({ glow, level, paused, progress, rainbow, speed, state });
  const blendRef = useRef<Blend>({ from: null, start: 0 });
  const drawRef = useRef<((now: number) => void) | null>(null);

  useEffect(() => {
    const previous = live.current.state;
    live.current = { glow, level, paused, progress, rainbow, speed, state };

    if (previous !== state) {
      const now = performance.now();
      const blending = blendRef.current.from !== null && now - blendRef.current.start < BLEND_MS;
      blendRef.current = { from: blending ? "snapshot" : previous, start: now };
    }
  }, [glow, level, paused, progress, rainbow, speed, state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    const ctx = canvas?.getContext("2d");

    if (canvas === null || wrapper === null || ctx === null || ctx === undefined || size === 0) {
      return noop;
    }

    const count = renderer.length * renderer.stride;
    const target = new Float32Array(count);
    const from = new Float32Array(count);
    const out = new Float32Array(count);
    const snapshot = new Float32Array(count);
    const angular = new Set(renderer.angular);
    let clock = 1.2;
    let factor = live.current.paused ? 0 : 1;
    let last = performance.now();
    let resolved = getComputedStyle(wrapper).color;
    let frames = 0;
    blendRef.current = { from: null, start: 0 };

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const mix = (weight: number) => {
      for (let i = 0; i < count; i += 1) {
        const a = from[i] ?? 0;
        const b = target[i] ?? 0;
        out[i] = angular.has(i % renderer.stride) ? lerpAngle(a, b, weight) : lerp(a, b, weight);
      }
    };

    const render = (now: number) => {
      const opts = live.current;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      factor += ((opts.paused ? 0 : 1) - factor) * (1 - Math.exp(-dt * 5));
      clock += dt * Math.max(0, opts.speed) * factor;
      frames += 1;

      if (frames % 30 === 0) {
        resolved = getComputedStyle(wrapper).color;
      }

      const frame = {
        level: opts.level ?? simulatedLevel(clock),
        progress: opts.progress ?? simulatedProgress(clock),
        t: clock,
      };

      renderer.sample(opts.state, frame, target);

      const blend = blendRef.current;
      const weight = blend.from === null ? 1 : easeInOut((now - blend.start) / BLEND_MS);

      if (blend.from !== null && weight < 1) {
        if (blend.from === "snapshot") {
          from.set(snapshot);
        } else {
          renderer.sample(blend.from, frame, from);
        }

        mix(weight);
      } else {
        out.set(target);
        blendRef.current = { from: null, start: 0 };
      }

      if (blend.from !== "snapshot") {
        snapshot.set(out);
      }

      const paint = opts.rainbow ? rotateHue(resolved, (clock * 36) % 360) : resolved;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = paint;
      ctx.strokeStyle = paint;
      ctx.shadowColor = paint;
      ctx.shadowBlur = opts.glow > 0 ? opts.glow * size * 0.06 : 0;
      renderer.draw({ compact: size < 48, ctx, size, t: clock }, out);
      ctx.globalAlpha = 1;
    };

    drawRef.current = render;
    render(performance.now());

    let unsubscribe: (() => void) | null = null;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting === true && !reducedMotion) {
        last = performance.now();
        unsubscribe ??= subscribeTick(render);
      } else {
        unsubscribe?.();
        unsubscribe = null;
      }
    });

    observer.observe(canvas);

    return () => {
      observer.disconnect();
      unsubscribe?.();
    };
  }, [reducedMotion, renderer, size]);

  useEffect(() => {
    if (reducedMotion) {
      drawRef.current?.(performance.now());
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- redraw the still frame when what it shows changes
  }, [reducedMotion, state, glow]);

  return (
    <output
      ref={wrapperRef}
      data-slot="loader"
      aria-label="Loading"
      className={cn("relative inline-block size-4 shrink-0 align-middle", className)}
      {...props}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2"
        style={{ height: size, width: size }}
      />
    </output>
  );
};

export { loaderFamilies } from "./loader-catalog";

export type { LoaderFamilyId } from "./loader-catalog";

export type { LoaderProps };
