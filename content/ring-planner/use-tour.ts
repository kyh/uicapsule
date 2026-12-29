import { useEffect, useEffectEvent, useReducer } from "react";

export interface TourStep {
  act: () => void;
  peek?: boolean;
  wait: number;
}

interface TourState {
  index: number;
  peek: boolean;
  touched: number;
}

type TourAction = { type: "advance"; count: number; peek: boolean } | { type: "touch" | "resume" };

const tourReducer = (state: TourState, action: TourAction) => {
  if (action.type === "advance") {
    return { ...state, index: (state.index + 1) % action.count, peek: action.peek };
  }

  if (action.type === "touch") {
    return { index: 0, peek: false, touched: state.touched + 1 };
  }

  return { ...state, touched: 0 };
};

export const useTour = ({
  enabled,
  idle,
  steps,
}: {
  enabled: boolean;
  idle: number;
  steps: TourStep[];
}) => {
  const [{ index, peek, touched }, dispatch] = useReducer(tourReducer, {
    index: 0,
    peek: false,
    touched: 0,
  });

  const wait = steps[index]?.wait ?? 1;

  const advance = useEffectEvent((at: number) => {
    const step = steps[at];

    if (document.hidden) {
      dispatch({ type: "touch" });

      return;
    }

    step?.act();
    dispatch({ count: steps.length, peek: step?.peek ?? false, type: "advance" });
  });

  useEffect(() => {
    if (!enabled) {
      return () => null;
    }

    const timer = window.setTimeout(
      () => {
        if (touched > 0) {
          dispatch({ type: "resume" });
        } else {
          advance(index);
        }
      },
      (touched > 0 ? idle : wait) * 1000,
    );

    return () => {
      window.clearTimeout(timer);
    };
  }, [enabled, idle, index, touched, wait]);

  const touch = () => {
    dispatch({ type: "touch" });
  };

  return {
    bind: {
      onKeyDown: touch,
      onPointerDown: touch,
      onPointerMove: touched > 0 ? touch : undefined,
    },
    peek: peek && enabled,
  };
};
