import { useEffect, useRef } from "react";
import type { RefObject } from "react";

const noop = () => null;

export type TourStep = "bank" | "feed";

const STEPS: readonly { step: TourStep; wait: number }[] = [
  { step: "feed", wait: 1700 },
  { step: "bank", wait: 5200 },
  { step: "feed", wait: 3800 },
  { step: "feed", wait: 9000 },
  { step: "bank", wait: 5200 },
  { step: "feed", wait: 3800 },
  { step: "feed", wait: 7500 },
];

const IDLE = 8000;

/** Runs the page by itself, steps aside on any input and picks up again once left alone. */
export const useTour = (
  enabled: boolean,
  stageRef: RefObject<HTMLElement | null>,
  onStep: (step: TourStep) => void,
) => {
  const stepRef = useRef(onStep);

  useEffect(() => {
    stepRef.current = onStep;
  });

  useEffect(() => {
    const stage = stageRef.current;

    if (!enabled || !stage) {
      return noop;
    }

    let timer = 0;
    let index = 0;

    const schedule = () => {
      const next = STEPS[index % STEPS.length];

      timer = window.setTimeout(() => {
        index += 1;

        if (next && document.visibilityState === "visible") {
          stepRef.current(next.step);
        }

        schedule();
      }, next?.wait ?? IDLE);
    };

    const yieldTour = () => {
      window.clearTimeout(timer);
      index = 0;
      timer = window.setTimeout(schedule, IDLE);
    };

    const inputs = ["pointermove", "pointerdown", "keydown", "wheel"] as const;
    schedule();

    for (const input of inputs) {
      stage.addEventListener(input, yieldTour, { passive: true });
    }

    return () => {
      window.clearTimeout(timer);

      for (const input of inputs) {
        stage.removeEventListener(input, yieldTour);
      }
    };
  }, [enabled, stageRef]);
};
