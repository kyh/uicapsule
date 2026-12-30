import { useEffect, useEffectEvent } from "react";

const noop = () => null;

const HIDDEN_POLL = 500;

interface IdleTourOptions {
  enabled: boolean;
  /** Milliseconds between steps. */
  interval: number;
  onStep: (index: number) => void;
}

/** Calls `onStep` with a rising index for as long as it is enabled and the page is visible. */
export const useIdleTour = ({ enabled, interval, onStep }: IdleTourOptions) => {
  const step = useEffectEvent(onStep);

  useEffect(() => {
    if (!enabled) {
      return noop;
    }

    let timer = 0;

    const play = (index: number) => {
      if (document.hidden) {
        timer = window.setTimeout(play, HIDDEN_POLL, index);

        return;
      }

      step(index);
      timer = window.setTimeout(play, interval, index + 1);
    };

    timer = window.setTimeout(play, 900, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [enabled, interval]);
};
