"use client";

import { useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useMotionValueEvent, useReducedMotion, useSpring } from "motion/react";
import type { MotionValue } from "motion/react";

import type { Performer } from "./performer";
import type { LaneId } from "./take";

import { REST } from "./take";

const STEP = 0.005;

const ARROWS = new Set([
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
]);

export const LANE_STEP = STEP * 2;

const quantize = (value: number) => Math.round(value / STEP) * STEP;

export const useGlide = (value: MotionValue<number>, stiffness = 520, damping = 38) => {
  const sprung = useSpring(value, { damping, restDelta: 0.0005, stiffness });

  return useReducedMotion() === true ? value : sprung;
};

/** One lane as a Base UI slider wants it, plus the hold that keeps playback off it. */
export const useLane = (performer: Performer, lane: LaneId) => {
  const source = performer.values[lane];
  const [value, setValue] = useState(() => quantize(source.get()));

  useMotionValueEvent(source, "change", (next) => {
    setValue(quantize(next));
  });

  const hold = () => {
    performer.grab(lane);

    const drop = () => {
      performer.letGo(lane);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
    };

    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
  };

  return {
    handleChange: (next: number) => {
      performer.move(lane, next);
    },
    handleGrab: (event: PointerEvent) => {
      if (event.button === 0) {
        hold();
      }
    },
    handleKeyDown: (event: KeyboardEvent) => {
      if (ARROWS.has(event.key)) {
        performer.grab(lane);
      }
    },
    handleKeyUp: () => {
      performer.letGo(lane);
    },
    handleReset: () => {
      performer.grab(lane);
      performer.move(lane, REST[lane]);
      performer.letGo(lane);
    },
    value,
  };
};
