"use client";

import type { ComponentProps } from "react";
import { Slider } from "@base-ui/react/slider";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import type { Performer } from "./performer";
import type { LaneId } from "./take";

import { LANE_STEP, useGlide, useLane } from "./use-lane";

interface FaderProps {
  color: string;
  label: string;
  lane: LaneId;
  name: string;
  performer: Performer;
}

export const Fader = ({
  color,
  label,
  lane,
  name,
  performer,
  className,
  ...props
}: FaderProps & Omit<ComponentProps<"div">, keyof FaderProps>) => {
  const { handleChange, handleGrab, handleKeyDown, handleKeyUp, handleReset, value } = useLane(
    performer,
    lane,
  );

  const glide = useGlide(performer.values[lane]);
  const travel = useTransform(() => `${String((1 - glide.get()) * 100)}%`);

  return (
    <div
      data-slot="midi-controller-fader"
      {...props}
      className={cn("flex h-full flex-1 flex-col items-center", className)}
    >
      <Slider.Root
        orientation="vertical"
        thumbAlignment="edge-client-only"
        max={1}
        min={0}
        step={LANE_STEP}
        largeStep={0.1}
        value={value}
        onValueChange={handleChange}
        className="group/fader relative my-2.5 min-h-0 flex-1"
        onDoubleClick={handleReset}
        onKeyDownCapture={handleKeyDown}
        onKeyUpCapture={handleKeyUp}
        onPointerDownCapture={handleGrab}
      >
        <Slider.Control className="relative flex h-full w-11 cursor-ns-resize touch-none justify-center">
          <Slider.Track className="h-full w-3 rounded-[0.6em] bg-[#080808] shadow-[inset_0_1px_0.3em_rgb(0_0_0/0.8),0_1px_0_rgb(255_255_255/0.05)]">
            <span
              aria-hidden
              className="absolute inset-y-2.5 left-1/2 w-0.5 -translate-x-1/2 bg-black"
            />
            <Slider.Thumb
              aria-label={name}
              getAriaValueText={(_text, at) => `${String(Math.round(at * 100))}%`}
              className="h-16 w-9 outline-0"
            />
          </Slider.Track>
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 bottom-16"
            style={{ y: travel }}
          >
            <span className="absolute top-0 left-1/2 flex h-16 w-9 -translate-x-1/2 items-center justify-center rounded-[0.4em] bg-linear-to-b from-[#2a2a2a] to-[#1a1a1a] shadow-[0_0.4em_0.8em_rgb(0_0_0/0.6),0_1px_0.2em_rgb(0_0_0/0.8),inset_0_1px_0_rgb(255_255_255/0.15)] transition-[filter] duration-150 group-hover/fader:brightness-115 group-has-[input:focus-visible]/fader:outline-2 group-has-[input:focus-visible]/fader:outline-offset-2 group-has-[input:focus-visible]/fader:outline-white/80 group-data-dragging/fader:brightness-135">
              <span className="h-2/5 w-4/5 rounded-[0.2em] bg-linear-to-b from-[#111] to-[#222] shadow-[inset_0_1px_0.2em_rgb(0_0_0/0.8)]" />
              <span
                className="absolute h-0.5 w-4/5"
                style={{
                  backgroundColor: color,
                  boxShadow: `0 0 calc(0.5em * var(--glow)) color-mix(in oklab, ${color} 55%, transparent)`,
                }}
              />
            </span>
          </motion.span>
        </Slider.Control>
      </Slider.Root>
      <span aria-hidden className="mt-2 text-[1em] tracking-[0.11em] text-[#757575] uppercase">
        {label}
      </span>
    </div>
  );
};
