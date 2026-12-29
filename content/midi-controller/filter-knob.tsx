"use client";

import { useRef } from "react";
import type { ComponentProps } from "react";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import type { Performer } from "./performer";

import { LaneSlider } from "./lane-slider";
import { useGlide, useLane } from "./use-lane";

const SWEEP = 270;
const DRAG_TRAVEL = 190;

interface FilterKnobProps {
  color: string;
  label: string;
  performer: Performer;
}

export const FilterKnob = ({
  color,
  label,
  performer,
  className,
  ...props
}: FilterKnobProps & Omit<ComponentProps<"div">, keyof FilterKnobProps>) => {
  const { handleGrab, handleReset } = useLane(performer, "cutoff");
  const last = useRef({ x: 0, y: 0 });
  const glide = useGlide(performer.values.cutoff);
  const rotate = useTransform(() => (glide.get() - 0.5) * SWEEP);

  return (
    <div
      data-slot="midi-controller-knob"
      {...props}
      className={cn("group/knob relative size-20", className)}
    >
      <LaneSlider label={label} lane="cutoff" performer={performer} />
      <div
        className="absolute inset-0 flex cursor-ns-resize touch-none items-center justify-center rounded-full bg-[conic-gradient(from_180deg,#111_0%,#222_10%,#111_20%,#222_30%,#111_40%,#222_50%,#111_60%,#222_70%,#111_80%,#222_90%,#111_100%)] shadow-[inset_0_0_1em_#000,0_0.5em_1em_rgb(0_0_0/0.5)] group-has-[input:focus-visible]/knob:outline-2 group-has-[input:focus-visible]/knob:outline-white/80"
        onDoubleClick={handleReset}
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId);
            last.current = { x: event.clientX, y: event.clientY };
            handleGrab(event);
          }
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            const { x, y } = last.current;
            const change = y - event.clientY + (event.clientX - x);
            last.current = { x: event.clientX, y: event.clientY };
            performer.move("cutoff", performer.values.cutoff.get() + change / DRAG_TRAVEL);
          }
        }}
      >
        <div className="relative size-[6em] rounded-full border border-black bg-[radial-gradient(circle_at_30%_30%,#3a3a3a,#1a1a1a)] shadow-[0_1em_1.5em_rgb(0_0_0/0.6),inset_0_1px_1px_rgb(255_255_255/0.1)] transition-[filter] duration-150 group-hover/knob:brightness-120">
          <motion.span aria-hidden className="absolute inset-0" style={{ rotate }}>
            <span className="absolute inset-0.5 rounded-full border-2 border-dashed border-[#222] opacity-60" />
            <span
              className="absolute top-[0.5em] left-1/2 h-3 w-1 -translate-x-1/2 rounded-[0.2em]"
              style={{
                backgroundColor: color,
                boxShadow: `0 0 calc(0.8em * var(--glow)) color-mix(in oklab, ${color} 60%, transparent)`,
              }}
            />
          </motion.span>
        </div>
      </div>
    </div>
  );
};
