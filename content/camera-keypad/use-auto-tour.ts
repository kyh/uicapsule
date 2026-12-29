import { useEffect, useEffectEvent } from "react";

import type { KeyId } from "./pose";

const noop = () => null;

interface TourStep {
  hold: number;
  keys: readonly KeyId[];
  rest: number;
}

const TOUR: readonly TourStep[] = [
  { hold: 150, keys: ["center"], rest: 850 },
  { hold: 730, keys: ["left"], rest: 90 },
  { hold: 860, keys: ["up"], rest: 260 },
  { hold: 960, keys: ["zoomIn"], rest: 420 },
  { hold: 160, keys: ["snapshot"], rest: 1100 },
  { hold: 150, keys: ["center"], rest: 600 },
  { hold: 1420, keys: ["right"], rest: 80 },
  { hold: 800, keys: ["down"], rest: 160 },
  { hold: 900, keys: ["focusNear"], rest: 700 },
  { hold: 130, keys: ["zoomIn"], rest: 110 },
  { hold: 130, keys: ["zoomIn"], rest: 500 },
  { hold: 1150, keys: ["focusFar"], rest: 700 },
];

const HIDDEN_POLL = 400;

interface AutoTourOptions {
  enabled: boolean;
  onPress: (key: KeyId) => void;
  onRelease: (key: KeyId) => void;
}

/** Plays the pad by itself, one key after another, for as long as it is enabled. */
export const useAutoTour = ({ enabled, onPress, onRelease }: AutoTourOptions) => {
  const press = useEffectEvent(onPress);
  const release = useEffectEvent(onRelease);

  useEffect(() => {
    if (!enabled) {
      return noop;
    }

    let timer = 0;
    let down: readonly KeyId[] = [];

    const play = (index: number) => {
      const step = TOUR[index % TOUR.length];

      if (!step) {
        return;
      }

      if (document.hidden) {
        timer = window.setTimeout(play, HIDDEN_POLL, index);

        return;
      }

      down = step.keys;

      for (const key of down) {
        press(key);
      }

      timer = window.setTimeout(() => {
        for (const key of down) {
          release(key);
        }

        down = [];
        timer = window.setTimeout(play, step.rest, index + 1);
      }, step.hold);
    };

    timer = window.setTimeout(play, 500, 0);

    return () => {
      window.clearTimeout(timer);

      for (const key of down) {
        release(key);
      }
    };
  }, [enabled]);
};
