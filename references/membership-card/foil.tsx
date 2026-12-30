"use client";

import { useEffect } from "react";
import type { ComponentProps, PointerEvent } from "react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

const FOLLOW = { damping: 26, mass: 0.6, stiffness: 170 };
const STOPS = 6;
const HUE_SWAY = 28;
const REST_SWAY = 0.8;
const POINTER_TURN = 150;

export interface FoilSettings {
  /** First hue of the foil, in degrees. */
  hue?: number;
  /** How far around the color wheel the foil runs, in degrees. */
  spread?: number;
  /** Speed of the resting shimmer; 0 leaves it to the pointer. */
  shimmer?: number;
}

export interface FoilLight {
  /** Pointer position over the card, from -1 to 1, smoothed. */
  x: MotionValue<number>;
  y: MotionValue<number>;
  /** Horizontal place of the highlight, from -1 to 1. */
  glare: MotionValue<number>;
  angle: MotionValue<number>;
  hue: MotionValue<number>;
  spread: number;
}

export const useFoilLight = ({ hue = 0, spread = 360, shimmer = 1 }: FoilSettings) => {
  const reduced = useReducedMotion() === true;
  const x = useSpring(0, FOLLOW);
  const y = useSpring(0, FOLLOW);
  const held = useSpring(0, FOLLOW);
  const drift = useMotionValue(0);
  const base = useMotionValue(hue);

  useEffect(() => {
    base.set(hue);
  }, [base, hue]);

  useAnimationFrame((_, delta) => {
    if (!reduced && shimmer > 0) {
      drift.set(drift.get() + (Math.min(delta, 64) / 1000) * shimmer);
    }
  });

  const angle = useTransform(() => 40 + drift.get() * 60 + x.get() * POINTER_TURN);

  const shifted = useTransform(
    () => base.get() + Math.sin(drift.get() * 0.9) * HUE_SWAY + y.get() * HUE_SWAY,
  );

  const glare = useTransform(
    () => x.get() + Math.sin(drift.get() * 1.3) * REST_SWAY * (1 - held.get()),
  );

  const track = ({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) => {
    const box = currentTarget.getBoundingClientRect();
    x.set(((clientX - box.left) / box.width) * 2 - 1);
    held.set(1);
    y.set(((clientY - box.top) / box.height) * 2 - 1);
  };

  const release = () => {
    held.set(0);
    x.set(0);
    y.set(0);
  };

  const light: FoilLight = { angle, glare, hue: shifted, spread, x, y };

  return { light, release, track };
};

interface Tone {
  saturation: number;
  lightness: number;
  offset: number;
}

const conic = (angle: number, hue: number, spread: number, tone: Tone, origin = "50% 50%") => {
  const half = STOPS / 2;

  const stops = Array.from({ length: STOPS + 1 }, (_, index) => {
    const isFull = spread >= 360;
    const along = isFull ? index / STOPS : 1 - Math.abs(index - half) / half;
    const lift = index % 2 === 0 ? 3 : -2;

    return `hsl(${hue + tone.offset + along * spread} ${tone.saturation}% ${tone.lightness + lift}%)`;
  });

  return `conic-gradient(from ${angle}deg at ${origin}, ${stops.join(", ")})`;
};

export interface FoilProps {
  light: FoilLight;
  /** Where the colors fan out from, as a CSS position. */
  origin?: string;
}

export const Foil = ({
  light,
  origin,
  className,
  ...props
}: FoilProps & Omit<ComponentProps<"span">, keyof FoilProps>) => {
  const { angle, glare: highlight, hue, spread, x, y } = light;

  const rim = useTransform(() =>
    conic(angle.get(), hue.get(), spread, { lightness: 74, offset: 0, saturation: 92 }, origin),
  );

  const face = useTransform(() =>
    conic(
      180 - angle.get(),
      hue.get(),
      spread,
      { lightness: 87, offset: 30, saturation: 100 },
      origin,
    ),
  );

  const glareX = useTransform(highlight, [-1, 1], [0, 100]);
  const glareY = useTransform(y, [-1, 1], [-20, 120]);

  const glare = useTransform(
    () =>
      `radial-gradient(34% 130% at ${glareX.get()}% ${glareY.get()}%, rgb(255 255 255 / 0.95), rgb(255 255 255 / 0) 100%)`,
  );

  const ruling = useTransform(
    () =>
      `repeating-linear-gradient(${72 + x.get() * 24}deg, rgb(255 255 255 / 0) 0 1.5px, rgb(255 255 255 / 0.5) 2.5px, rgb(120 90 255 / 0.12) 3.5px 4px)`,
  );

  return (
    <span
      aria-hidden
      data-slot="membership-card-foil"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      {...props}
    >
      <motion.span className="absolute inset-0" style={{ backgroundImage: rim }} />
      <motion.span
        className="absolute inset-0.5 rounded-[inherit] blur-[1px]"
        style={{ backgroundImage: face }}
      />
      <motion.span
        className="absolute inset-0 mix-blend-soft-light"
        style={{ backgroundImage: ruling }}
      />
      <motion.span
        className="absolute inset-0 mix-blend-overlay"
        style={{ backgroundImage: glare }}
      />
    </span>
  );
};

export const FoilRim = ({
  light,
  className,
  ...props
}: Pick<FoilProps, "light"> & ComponentProps<"span">) => {
  const { angle, hue, spread } = light;

  const ring = useTransform(() =>
    conic(angle.get() * 1.5, hue.get(), spread, { lightness: 78, offset: 0, saturation: 95 }),
  );

  return (
    <span
      aria-hidden
      data-slot="membership-card-rim"
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] p-[1.5px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]",
        className,
      )}
      {...props}
    >
      <motion.span
        className="absolute inset-0 rounded-[inherit]"
        style={{ backgroundImage: ring }}
      />
    </span>
  );
};
