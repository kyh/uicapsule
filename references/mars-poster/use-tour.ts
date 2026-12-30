import { useEffect, useEffectEvent, useReducer } from "react";

interface TourState {
  index: number;
  touched: number;
}

interface TourAction {
  type: "advance" | "touch" | "resume";
}

const tourReducer = (state: TourState, { type }: TourAction) => {
  if (type === "advance") {
    return { ...state, index: state.index + 1 };
  }

  return type === "touch" ? { ...state, touched: state.touched + 1 } : { ...state, touched: 0 };
};

export interface TourOptions {
  /** Runs one step; `index` counts up for as long as nobody touches the page. */
  act: (index: number) => void;
  enabled: boolean;
  /** Seconds without input before the tour picks up again. */
  idle: number;
  /** Seconds between steps. */
  interval: number;
}

export const useTour = ({ act, enabled, idle, interval }: TourOptions) => {
  const [{ index, touched }, dispatch] = useReducer(tourReducer, { index: 0, touched: 0 });

  const advance = useEffectEvent((at: number) => {
    if (!document.hidden) {
      act(at);
    }

    dispatch({ type: "advance" });
  });

  useEffect(() => {
    if (!enabled) {
      return () => null;
    }

    const wait = touched > 0 ? idle : interval;

    const timer = window.setTimeout(() => {
      if (touched > 0) {
        dispatch({ type: "resume" });
      } else {
        advance(index);
      }
    }, wait * 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [enabled, idle, index, interval, touched]);

  return () => {
    dispatch({ type: "touch" });
  };
};
