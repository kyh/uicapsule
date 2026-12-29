import { useEffect, useRef } from "react";

export interface TourStep {
  wait: number;
  run: () => void;
}

interface TourOptions {
  enabled: boolean;
  /** A new value starts the tour over. */
  resetKey: string;
  steps: readonly TourStep[];
  onYield: () => void;
  onRestart: () => void;
}

const HOVER_PAUSE = 2200;
const IDLE = 10_000;
const MAX_FRAME = 64;

export const useTour = ({ enabled, resetKey, steps, onYield, onRestart }: TourOptions) => {
  const latest = useRef({ onRestart, onYield, resetKey, steps });
  const hoveredAt = useRef(Number.NEGATIVE_INFINITY);
  const touchedAt = useRef<number | null>(null);

  useEffect(() => {
    latest.current = { onRestart, onYield, resetKey, steps };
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

      if (touchedAt.current !== null) {
        if (now - touchedAt.current > IDLE) {
          touchedAt.current = null;
          index = 0;
          waited = 0;
          latest.current.onRestart();
        }

        return;
      }

      if (now - hoveredAt.current < HOVER_PAUSE) {
        return;
      }

      waited += delta;

      const step = latest.current.steps[index];

      if (!step) {
        index = 0;
        waited = 0;
        latest.current.onRestart();
      } else if (waited >= step.wait) {
        index += 1;
        waited = 0;
        step.run();
      }
    };

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [enabled]);

  return {
    onKeyDownCapture: () => {
      touchedAt.current = performance.now();
      latest.current.onYield();
    },
    onPointerDownCapture: () => {
      touchedAt.current = performance.now();
      latest.current.onYield();
    },
    onPointerMoveCapture: () => {
      hoveredAt.current = performance.now();
    },
  };
};
