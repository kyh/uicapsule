import { useEffect, useReducer, useRef } from "react";
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";

import type { TunerStation } from "./tuner-dial";
import { clamp, settleOn, signalAt } from "./tuner-dial";

const noop = () => null;

const IDLE = 6000;
const LOCKED = 0.96;

interface TunerState {
  dragging: boolean;
  touring: boolean;
  tuned: TunerStation | null;
  value: number;
}

type TunerAction =
  | { type: "drag"; dragging: boolean }
  | { type: "lock"; station: TunerStation | null }
  | { type: "tour"; touring: boolean }
  | { type: "tune"; value: number };

const reduce = (state: TunerState, action: TunerAction) => {
  switch (action.type) {
    case "drag": {
      return { ...state, dragging: action.dragging };
    }

    case "lock": {
      return state.tuned === action.station ? state : { ...state, tuned: action.station };
    }

    case "tour": {
      return state.touring === action.touring ? state : { ...state, touring: action.touring };
    }

    case "tune": {
      return state.value === action.value ? state : { ...state, value: action.value };
    }

    default: {
      return state;
    }
  }
};

interface TunerOptions {
  autoPlay?: boolean;
  capture: number;
  defaultValue?: number;
  detent?: number;
  dwell?: number;
  max: number;
  min: number;
  onTune?: (station: TunerStation | null) => void;
  onValueChange?: (frequency: number) => void;
  stations: readonly TunerStation[];
}

export const useTuner = ({
  autoPlay = true,
  capture,
  defaultValue = 91.2,
  detent = 0.45,
  dwell = 1.7,
  max,
  min,
  onTune,
  onValueChange,
  stations,
}: TunerOptions) => {
  const still = useReducedMotion() === true;
  const start = clamp(defaultValue, min, max);
  const frequency = useMotionValue(start);

  const [state, dispatch] = useReducer(reduce, {
    dragging: false,
    touring: autoPlay,
    tuned: null,
    value: start,
  });

  const strength = useTransform(() => signalAt(frequency.get(), stations, capture).strength);
  const idle = useRef(0);
  const busy = useRef(false);

  const listen = (at: number) => {
    const signal = signalAt(at, stations, capture);
    const station = signal.strength > LOCKED ? signal.station : null;

    if (station !== state.tuned) {
      dispatch({ station, type: "lock" });
      onTune?.(station);
    }
  };

  useMotionValueEvent(frequency, "change", listen);

  useEffect(() => {
    const signal = signalAt(frequency.get(), stations, capture);

    dispatch({ station: signal.strength > LOCKED ? signal.station : null, type: "lock" });
  }, [capture, frequency, stations]);

  const glide = (value: number, visualDuration: number) => {
    if (still) {
      frequency.jump(value);
      listen(value);
    } else {
      animate(frequency, value, { bounce: 0.12, type: "spring", visualDuration });
    }
  };

  const wake = () => {
    dispatch({ touring: false, type: "tour" });
    window.clearTimeout(idle.current);

    if (autoPlay) {
      const resume = () => {
        idle.current = window.setTimeout(() => {
          if (busy.current) {
            resume();
          } else {
            dispatch({ touring: true, type: "tour" });
          }
        }, IDLE);
      };

      resume();
    }
  };

  const tune = (value: number, visualDuration = 0.18) => {
    const next = clamp(value, min, max);

    wake();
    dispatch({ type: "tune", value: next });
    glide(next, visualDuration);

    if (next !== state.value) {
      onValueChange?.(next);
    }
  };

  const touring = state.touring && !still && stations.length > 0;

  useEffect(() => {
    if (!touring) {
      return noop;
    }

    const order = stations.toSorted((a, b) => a.frequency - b.frequency);
    const next = order.find((one) => one.frequency > frequency.get() + 0.05) ?? order[0];
    let sweep = noop;

    if (!next) {
      return noop;
    }

    let live = true;

    const scan = (target: TunerStation, delay: number) => {
      const travel = Math.abs(target.frequency - frequency.get());

      const controls = animate(frequency, target.frequency, {
        delay,
        duration: clamp(0.7 + travel * 0.11, 0.9, 2.4),
        ease: [0.5, 0, 0.2, 1],
        onComplete: () => {
          const index = order.indexOf(target);
          const following = order[(index + 1) % order.length];

          dispatch({ type: "tune", value: target.frequency });

          if (live && following) {
            scan(following, dwell);
          }
        },
      });

      sweep = () => {
        controls.stop();

        return null;
      };
    };

    scan(next, Math.min(0.7, dwell));

    return () => {
      live = false;
      sweep();
    };
  }, [dwell, frequency, stations, touring]);

  useEffect(
    () => () => {
      window.clearTimeout(idle.current);
    },
    [],
  );

  return {
    drag: (dragging: boolean) => {
      busy.current = dragging;
      dispatch({ dragging, type: "drag" });
    },
    dragging: state.dragging,
    frequency,
    hold: (held: boolean) => {
      busy.current = held;
    },
    seek: (direction: -1 | 1) => {
      const beyond = stations
        .map((one) => one.frequency)
        .filter((one) => (one - state.value) * direction > 0.05)
        .toSorted((a, b) => (a - b) * direction);

      tune(beyond[0] ?? (direction === 1 ? max : min), 0.45);
    },
    still,
    strength,
    tune,
    tuned: state.tuned,
    turnTo: (raw: number) => {
      tune(settleOn(raw, stations, detent));
    },
    value: state.value,
    wake,
  };
};

export type Tuner = ReturnType<typeof useTuner>;
