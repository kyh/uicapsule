"use client";

import { useEffect, useImperativeHandle, useMemo, useRef } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";
import type { MotionValue } from "motion/react";
import { createFlame } from "./flame-engine";
import type { Flame, FlameSettings } from "./flame-engine";

const noop = () => null;

export interface Fuel {
  /** How hard it flares, 1 is a full catch. */
  power: number;
  /** Where it lands, as fractions of the field. */
  x: number;
  y: number;
}

interface EmberFieldProps extends Partial<Omit<FlameSettings, "still">> {
  /** Receives the temperature of the fire in degrees Celsius, every frame. */
  celsius?: MotionValue<number>;
  /** Throws fuel on the fire whenever a new object is passed. */
  fuel?: Fuel | null;
}

/**
 * A fire that fills its positioned parent. Moving a pointer anywhere over that parent fans it, holding
 * the pointer down works the bellows. It sleeps when hidden, offscreen or, under reduced motion, settled.
 */
export const EmberField = ({
  celsius,
  className,
  core = "#fff7e0",
  fuel = null,
  halo = "#d96b27",
  intensity = 1,
  lit = true,
  mark = null,
  maxPixelRatio = 1.25,
  ref,
  rise = 1,
  sparks = 90,
  turbulence = 1,
  wind = 1,
  ...props
}: EmberFieldProps & Omit<ComponentProps<"canvas">, keyof EmberFieldProps>) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useImperativeHandle<HTMLCanvasElement | null, HTMLCanvasElement | null>(
    ref,
    () => canvasRef.current,
    [],
  );

  const flameRef = useRef<Flame | null>(null);
  const still = useReducedMotion() ?? false;

  const settings = useMemo<FlameSettings>(
    () => ({
      core,
      halo,
      intensity,
      lit,
      mark,
      maxPixelRatio,
      rise,
      sparks,
      still,
      turbulence,
      wind,
    }),
    [core, halo, intensity, lit, mark, maxPixelRatio, rise, sparks, still, turbulence, wind],
  );

  const settingsRef = useRef(settings);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = canvas?.parentElement;

    if (!canvas || !stage) {
      return noop;
    }

    const flame = createFlame({
      canvas,
      onReading: (reading) => {
        celsius?.set(reading.celsius);
      },
      settings: settingsRef.current,
    });

    flameRef.current = flame;

    if (!flame) {
      return noop;
    }

    let onscreen = true;
    let last: { x: number; y: number } | null = null;

    const locate = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();

      return {
        x: (event.clientX - box.left) / Math.max(1, box.width),
        y: (event.clientY - box.top) / Math.max(1, box.height),
      };
    };

    const refresh = () => {
      flame.run(onscreen && document.visibilityState === "visible");
    };

    const handleMove = (event: PointerEvent) => {
      const point = locate(event);

      if (last) {
        flame.fan(point.x, point.y, point.x - last.x, point.y - last.y);
      }

      if (event.buttons === 0) {
        flame.press(null);
      }

      last = point;
    };

    const handleDown = (event: PointerEvent) => {
      const { target } = event;

      if (
        target instanceof Element &&
        target.closest("a, button, input, textarea, [role=button]")
      ) {
        return;
      }

      last = locate(event);
      flame.press(last);
    };

    const handleRelease = () => {
      flame.press(null);
    };

    const handleLeave = () => {
      last = null;
      flame.press(null);
    };

    const sizes = new ResizeObserver(flame.resize);

    const sight = new IntersectionObserver(([entry]) => {
      onscreen = entry?.isIntersecting ?? true;
      refresh();
    });

    sizes.observe(canvas);
    sight.observe(canvas);
    document.addEventListener("visibilitychange", refresh);
    stage.addEventListener("pointermove", handleMove);
    stage.addEventListener("pointerdown", handleDown);
    stage.addEventListener("pointerup", handleRelease);
    stage.addEventListener("pointercancel", handleLeave);
    stage.addEventListener("pointerleave", handleLeave);
    refresh();

    return () => {
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      stage.removeEventListener("pointermove", handleMove);
      stage.removeEventListener("pointerdown", handleDown);
      stage.removeEventListener("pointerup", handleRelease);
      stage.removeEventListener("pointercancel", handleLeave);
      stage.removeEventListener("pointerleave", handleLeave);
      flame.destroy();
      flameRef.current = null;
    };
  }, [celsius]);

  useEffect(() => {
    settingsRef.current = settings;
    flameRef.current?.set(settings);
  }, [settings]);

  useEffect(() => {
    if (fuel) {
      flameRef.current?.feed(fuel.x, fuel.y, fuel.power);
    }
  }, [fuel]);

  return (
    <canvas
      aria-hidden="true"
      data-slot="ember-field"
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
      style={{
        background: lit
          ? `radial-gradient(ellipse 28% 52% at 50% 46%, ${core}, ${halo} 55%, #030303 100%)`
          : "#030303",
      }}
      {...props}
      ref={canvasRef}
    />
  );
};
