"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps, RefObject } from "react";
import { Slider } from "@base-ui/react/slider";
import { useMotionValueEvent } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { ditherMask, leanOf, rankAt, REST, TILE } from "./dither";

const FLICKER_MS = 70;

export interface DissolveProps {
  /** Size of the squares the text breaks into. */
  cell?: number;
  /** Which end of the tuning eats the text. */
  end: "noise" | "signal";
  /** Sixteenths missing at that end. */
  most?: number;
  noise: MotionValue<number>;
  /** Lines the squares up with a wave drawn on this element. */
  surface?: RefObject<HTMLElement | null>;
}

/** Text that breaks into ordered-dither squares as the tuning leaves it. */
export const Dissolve = ({
  cell = 2,
  end,
  most = 7,
  noise,
  surface,
  className,
  ...props
}: DissolveProps & Omit<ComponentProps<"span">, keyof DissolveProps>) => {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return () => null;
    }

    const area = surface?.current;
    const shown = { at: 0, mask: "" };

    const line = (hop: number) => {
      const box = element.getBoundingClientRect();
      const origin = area?.getBoundingClientRect() ?? box;
      const tile = cell * TILE;
      const x = hop - ((box.left - origin.left) % tile);
      const y = hop - ((box.top - origin.top) % tile);
      element.style.maskPosition = `${String(x)}px ${String(y)}px`;
    };

    const apply = (value: number) => {
      const { clean, dirty } = leanOf(value);
      const lost = end === "noise" ? dirty : clean;
      const mask = ditherMask(Math.round(Math.max(0, lost - 0.12) * 1.14 * most), cell);
      const now = performance.now();
      const flickers = area !== undefined && area !== null && end === "noise" && mask !== "none";
      const jumps = flickers && now - shown.at > FLICKER_MS;

      if (mask !== shown.mask || jumps) {
        shown.at = now;
        shown.mask = mask;
        element.style.maskImage = mask;
        line(jumps ? Math.floor(Math.random() * TILE) * cell : 0);
      }
    };

    apply(noise.get());

    return noise.on("change", apply);
  }, [cell, end, most, noise, surface]);

  return <span data-slot="dissolve" className={cn("block", className)} {...props} ref={ref} />;
};

const useTuning = <Value,>(noise: MotionValue<number>, read: (value: number) => Value) => {
  const [value, setValue] = useState(() => read(noise.get()));

  useMotionValueEvent(noise, "change", (next) => {
    setValue(read(next));
  });

  return value;
};

export interface ThroughputProps {
  noise: MotionValue<number>;
  /** Throughput at rest. */
  terabytes: number;
}

export const Throughput = ({ noise, terabytes }: ThroughputProps) => {
  const share = useTuning(noise, (value) => {
    const { clean, dirty } = leanOf(value);

    return Math.round((1 + clean * 0.6 - dirty * 0.94) * 50) / 50;
  });

  return (
    <span data-slot="throughput" className="tabular-nums">
      {Math.round(terabytes * share)}TB
    </span>
  );
};

export interface CarrierStatusProps {
  noise: MotionValue<number>;
  states: { clean: string; dirty: string; lost: string; rest: string };
}

export const CarrierStatus = ({ noise, states }: CarrierStatusProps) => {
  const state = useTuning(noise, (value) => {
    if (value < REST * 0.2) {
      return states.clean;
    }

    if (value > 0.88) {
      return states.lost;
    }

    return value > 0.58 ? states.dirty : states.rest;
  });

  return <span data-slot="carrier-status">{state}</span>;
};

const STRIP = { cols: 56, rows: 5 };

const stripPath = Array.from({ length: STRIP.cols * STRIP.rows }, (_, index) => {
  const x = index % STRIP.cols;
  const y = Math.floor(index / STRIP.cols);
  const along = x / (STRIP.cols - 1);
  const off = Math.abs(y - 2);
  const light = off === 0 ? 1.2 - along * 0.75 : along * (off === 1 ? 0.85 : 0.6);
  const wild = Math.sin(index * 127.1) * 43_758.5453;
  const jitter = (wild - Math.floor(wild) - 0.5) * along * 0.7;

  return light + jitter + rankAt(x, y) / 16 - 0.5 > 0.5
    ? `M${String(x * 6)} ${String(y * 6)}h5v5h-5z`
    : "";
}).join("");

export interface TuningStripProps {
  label: string;
  noise: MotionValue<number>;
  onTune: (value: number) => void;
}

/** The whole range as one strip of squares, from a clean line to static. */
export const TuningStrip = ({
  label,
  noise,
  onTune,
  className,
  ...props
}: TuningStripProps & Omit<ComponentProps<typeof Slider.Root<number>>, keyof TuningStripProps>) => {
  const value = useTuning(noise, (next) => Math.round(next * 200) / 200);

  return (
    <Slider.Root<number>
      data-slot="tuning-strip"
      className={cn("w-84 max-w-full", className)}
      largeStep={0.1}
      max={1}
      min={0}
      step={0.01}
      {...props}
      value={value}
      onValueChange={(next) => {
        onTune(next);
      }}
    >
      <Slider.Control className="flex h-11 cursor-ew-resize touch-pan-y items-center">
        <Slider.Track className="relative h-7.25 w-full">
          <svg
            aria-hidden="true"
            className="size-full fill-(--ink) opacity-55"
            preserveAspectRatio="none"
            viewBox={`0 0 ${String(STRIP.cols * 6 - 1)} ${String(STRIP.rows * 6 - 1)}`}
          >
            <path d={stripPath} />
          </svg>
          <Slider.Thumb
            aria-label={label}
            className="h-10 w-1.25 bg-(--text) shadow-[0_0_0_4px_var(--page)] outline-0 outline-offset-6 outline-(--text) has-focus-visible:outline-1"
            getAriaValueText={(_, next) => `${String(Math.round((1 - next) * 100))}% signal`}
          />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
};
