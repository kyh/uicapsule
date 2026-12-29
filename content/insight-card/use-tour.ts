import { useEffect, useRef } from "react";

export interface TourStep {
  wait: number;
  run: () => void;
}

interface TourOptions {
  enabled: boolean;
  steps: readonly TourStep[];
  /** A new value starts the tour over. */
  resetKey: string;
  /** Keeps the tour away for as long as it is true. */
  isHeld: () => boolean;
  onYield: () => void;
}

const HOVER_IDLE = 3500;
const PRESS_IDLE = 8000;
const HELD_IDLE = 1500;
const MAX_FRAME = 64;

export const useTour = ({ enabled, steps, resetKey, isHeld, onYield }: TourOptions) => {
  const latest = useRef({ isHeld, onYield, resetKey, steps });
  const resumeAt = useRef(0);

  useEffect(() => {
    latest.current = { isHeld, onYield, resetKey, steps };
  });

  useEffect(() => {
    if (!enabled) {
      return () => null;
    }

    let playing = latest.current.resetKey;
    let index = 0;
    let waited = 0;
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const delta = Math.min(MAX_FRAME, now - last);

      last = now;
      frame = requestAnimationFrame(tick);

      if (playing !== latest.current.resetKey) {
        playing = latest.current.resetKey;
        index = 0;
        waited = 0;
      }

      if (resumeAt.current > 0 && latest.current.isHeld()) {
        resumeAt.current = Math.max(resumeAt.current, now + HELD_IDLE);
      }

      if (now < resumeAt.current) {
        index = 0;
        waited = 0;

        return;
      }

      waited += delta;

      const step = latest.current.steps[index];

      if (step && waited >= step.wait) {
        index = (index + 1) % latest.current.steps.length;
        waited = 0;
        step.run();
      }
    };

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [enabled]);

  const yieldFor = (idle: number) => {
    if (!enabled) {
      return;
    }

    const now = performance.now();

    if (now >= resumeAt.current) {
      latest.current.onYield();
    }

    resumeAt.current = Math.max(resumeAt.current, now + idle);
  };

  return {
    onKeyDownCapture: () => {
      yieldFor(PRESS_IDLE);
    },
    onPointerDownCapture: () => {
      yieldFor(PRESS_IDLE);
    },
    onPointerMoveCapture: () => {
      yieldFor(HOVER_IDLE);
    },
  };
};
