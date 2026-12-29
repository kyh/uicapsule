import { useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  useAnimationFrame,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

const READOUT_STEP = 5;
const RESUME_AFTER = 3500;
const RAMP = 1200;
const COAST = 0.32;
const COAST_REST = 20;
const MAX_FRAME = 50;

const quantize = (minutes: number) => Math.round(minutes / READOUT_STEP) * READOUT_STEP;

interface TideClockOptions {
  /** Hours of tide per second while nobody is touching it. */
  speed: number;
  /** Minutes since the Unix epoch at which the clock starts. */
  start: number;
}

/**
 * Keeps the station's time. It runs on its own, stops the moment it is held, coasts after a flick
 * and picks up again once it has been left alone.
 */
export const useTideClock = ({ speed, start }: TideClockOptions) => {
  const elapsed = useMotionValue(0);
  const [readout, setReadout] = useState(0);
  const reduced = useReducedMotion() === true;
  const travel = useRef<AnimationPlaybackControls>(null);
  const isHeld = useRef(false);
  const coast = useRef(0);
  const quietSince = useRef(Number.NEGATIVE_INFINITY);

  useMotionValueEvent(elapsed, "change", (minutes) => {
    setReadout(quantize(minutes));
  });

  useAnimationFrame((_, delta) => {
    const seconds = Math.min(delta, MAX_FRAME) / 1000;

    if (coast.current !== 0) {
      elapsed.set(elapsed.get() + coast.current * seconds);
      coast.current *= Math.exp(-seconds / COAST);
      coast.current = Math.abs(coast.current) < COAST_REST ? 0 : coast.current;
    }

    const quiet = performance.now() - quietSince.current - RESUME_AFTER;

    if (reduced || isHeld.current || quiet < 0) {
      return;
    }

    const ramp = Math.min(1, quiet / RAMP);
    elapsed.set(elapsed.get() + seconds * speed * 60 * ramp);
  });

  useEffect(
    () => () => {
      travel.current?.stop();
    },
    [],
  );

  const touch = useCallback(() => {
    travel.current?.stop();
    coast.current = 0;
    quietSince.current = performance.now();
  }, []);

  const hold = useCallback(() => {
    touch();
    isHeld.current = true;
  }, [touch]);

  const settle = useCallback(() => {
    isHeld.current = false;
    quietSince.current = performance.now();
  }, []);

  const release = useCallback(
    (velocity: number) => {
      touch();
      isHeld.current = false;

      coast.current = reduced ? 0 : velocity;
    },
    [reduced, touch],
  );

  const scrubBy = useCallback(
    (minutes: number) => {
      elapsed.set(elapsed.get() + minutes);
    },
    [elapsed],
  );

  const goTo = useCallback(
    (minutes: number, isInstant: boolean) => {
      hold();
      const target = minutes - start;

      if (reduced || isInstant) {
        elapsed.set(target);

        return;
      }

      travel.current = animate(elapsed, target, {
        bounce: 0.12,
        type: "spring",
        visualDuration: 1.1,
      });
    },
    [elapsed, hold, reduced, start],
  );

  return { elapsed, goTo, hold, now: start + readout, reduced, release, scrubBy, settle };
};
