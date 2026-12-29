"use client";

import { useRef } from "react";
import type { ComponentProps } from "react";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { DeskLabel } from "./desk-label";

const TRAVEL = 170;
const LEAN = 9;
const SWEEP = 270;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

interface EncoderProps {
  /** Cap colour. */
  color: string;
  label: string;
  /** Live value, 0 to 1. */
  lane: MotionValue<number>;
  /** Accessible name. */
  name: string;
  onLaneChange: (value: number, smooth: boolean) => void;
  /** Value a double click returns to. */
  rest: number;
  size?: "large" | "small";
  value: number;
}

/** A soft-mounted encoder: drag any way to turn it, and the cap leans into the pull like the stick it is. */
export const Encoder = ({
  className,
  color,
  label,
  lane,
  name,
  onLaneChange,
  rest,
  size = "large",
  value,
  ...props
}: EncoderProps & Omit<ComponentProps<"div">, keyof EncoderProps>) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const gripRef = useRef<{ from: number; x: number; y: number } | null>(null);
  const leanX = useMotionValue(0);
  const leanY = useMotionValue(0);
  const turn = useTransform(() => (lane.get() - 0.5) * SWEEP);

  const release = () => {
    gripRef.current = null;
    const settle = { bounce: 0.45, type: "spring", visualDuration: 0.26 } as const;
    animate(leanX, 0, settle);
    animate(leanY, 0, settle);
  };

  return (
    <div
      data-slot="encoder"
      className={cn("flex flex-col items-center gap-3", className)}
      {...props}
    >
      <Slider.Root
        className={cn(
          "group/encoder relative cursor-grab touch-none rounded-full bg-[#e0e0e2] shadow-[inset_0_2px_4px_rgb(0_0_0/0.1),0_1px_0_rgb(255_255_255/0.8)] active:cursor-grabbing",
          size === "large" ? "size-12 md:size-16" : "size-10 md:size-12",
        )}
        max={100}
        min={0}
        value={Math.round(value * 100)}
        onDoubleClick={() => {
          onLaneChange(rest, true);
        }}
        onLostPointerCapture={release}
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            inputRef.current?.focus({ preventScroll: true });
            gripRef.current = { from: lane.get(), x: event.clientX, y: event.clientY };
          }
        }}
        onPointerMove={(event) => {
          const grip = gripRef.current;

          if (!grip) {
            return;
          }

          const dx = event.clientX - grip.x;
          const dy = event.clientY - grip.y;
          const pull = Math.hypot(dx, dy);
          const lean = (LEAN * Math.tanh(pull / 60)) / Math.max(pull, 1);
          leanX.set(dx * lean);
          leanY.set(dy * lean);
          onLaneChange(clamp(grip.from + (dx - dy) / TRAVEL), false);
        }}
        onValueChange={(next) => {
          onLaneChange(next / 100, true);
        }}
      >
        <Slider.Control className="pointer-events-none absolute inset-0">
          <Slider.Track className="size-full">
            <Slider.Thumb
              aria-label={name}
              className="size-full outline-0"
              getAriaValueText={(_text, at) => `${at}%`}
              inputRef={inputRef}
            />
          </Slider.Track>
        </Slider.Control>
        <motion.span
          aria-hidden="true"
          className="absolute inset-[17%] rounded-full shadow-[0_4px_6px_rgb(0_0_0/0.3),0_8px_12px_rgb(0_0_0/0.1),inset_0_2px_3px_rgb(255_255_255/0.3),inset_0_-2px_4px_rgb(0_0_0/0.2)] group-has-[input:focus-visible]/encoder:outline-2 group-has-[input:focus-visible]/encoder:outline-offset-3 group-has-[input:focus-visible]/encoder:outline-[#1e3246]"
          style={{ backgroundColor: color, x: leanX, y: leanY }}
        >
          <span className="absolute inset-[15%] rounded-full bg-linear-to-b from-white/10 to-black/10" />
          <motion.span className="absolute inset-0" style={{ rotate: turn }}>
            <span className="absolute top-[5%] left-1/2 h-[19%] w-0.5 -translate-x-1/2 rounded-full bg-white/70 mix-blend-plus-lighter shadow-[0_0_1px_rgb(0_0_0/0.35)]" />
          </motion.span>
        </motion.span>
      </Slider.Root>
      <DeskLabel>{label}</DeskLabel>
    </div>
  );
};
