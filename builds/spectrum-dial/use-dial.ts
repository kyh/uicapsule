import { useEffect, useReducer, useRef } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

import {
  DAY_MINUTES,
  eventAfter,
  minuteAt,
  restingHour,
  roundHour,
  seat,
  shortestTurn,
  unseat,
  wrapMinute,
} from "./clock";
import type { SpectrumEvent } from "./clock";
import { DEGREES_PER_HOUR } from "./sky";

const DISPLAY_STEP = 5;
const TAP_DISTANCE = 6;
const DEAD_ZONE = 0.05;
const COAST_SECONDS = 0.32;
const SETTLED_DELAY = 650;
const IDLE_DELAY = 3500;
const EVENT_SECONDS = 0.9;

const noop = () => null;

type Phase = "rest" | "settled" | "turning";

type Direction = 1 | -1;

interface DialState {
  engaged: boolean;
  held: boolean;
  minute: number;
  phase: Phase;
  sense: Direction;
}

type DialAction =
  | { type: "engage" }
  | { type: "hold"; held: boolean }
  | { type: "phase"; phase: Phase }
  | { type: "release" }
  | { type: "turn"; minute: number; sense: Direction };

const reduce = (state: DialState, action: DialAction) => {
  switch (action.type) {
    case "engage": {
      return { ...state, engaged: true };
    }

    case "hold": {
      return { ...state, engaged: true, held: action.held };
    }

    case "phase": {
      return state.phase === action.phase ? state : { ...state, phase: action.phase };
    }

    case "release": {
      return { ...state, engaged: false };
    }

    case "turn": {
      return state.minute === action.minute
        ? state
        : { ...state, minute: action.minute, sense: action.sense };
    }

    default: {
      return state;
    }
  }
};

const KEY_NUDGES = new Map<string, Direction>([
  ["ArrowDown", -1],
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
  ["ArrowUp", 1],
]);

const KEY_JUMPS = new Map<string, Direction>([
  ["PageDown", -1],
  ["PageUp", 1],
]);

const locate = (event: PointerEvent<HTMLElement>) => {
  const box = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - box.left - box.width / 2;
  const y = event.clientY - box.top - box.height / 2;

  return {
    central: Math.hypot(x, y) < box.width * DEAD_ZONE,
    pointedHour: ((Math.atan2(x, -y) * 180) / Math.PI - 90) / DEGREES_PER_HOUR,
  };
};

interface Gesture {
  moved: boolean;
  pointedHour: number;
  pointerId: number;
  raw: number;
  x: number;
  y: number;
}

interface DialOptions {
  autoplay: boolean;
  bounce: number;
  defaultValue: number;
  detents: number;
  events: SpectrumEvent[];
  inertia: number;
  onValueChange?: (minute: number) => void;
  pace: number;
  step: number;
  value?: number;
}

/** Turns drags, flicks, taps, keys and autoplay into one endless motion value, in hours. */
export const useDial = ({
  autoplay,
  bounce,
  defaultValue,
  detents,
  events,
  inertia,
  onValueChange,
  pace,
  step,
  value,
}: DialOptions) => {
  const startMinute = wrapMinute(value ?? defaultValue);

  const [state, dispatch] = useReducer(reduce, {
    engaged: false,
    held: false,
    minute: startMinute,
    phase: "rest",
    sense: 1,
  });

  const turn = useMotionValue(startMinute / 60);
  const travelRef = useRef<AnimationPlaybackControls>(null);
  const targetRef = useRef(startMinute / 60);
  const reportedRef = useRef(startMinute);
  const gestureRef = useRef<Gesture>(null);
  const reducedMotion = useReducedMotion() === true;

  useMotionValueEvent(turn, "change", (next) => {
    dispatch({
      minute: minuteAt(next, DISPLAY_STEP),
      sense: turn.getVelocity() < 0 ? -1 : 1,
      type: "turn",
    });
    const reported = minuteAt(next, step);

    if (reported !== reportedRef.current) {
      reportedRef.current = reported;
      onValueChange?.(reported);
    }
  });

  const travel = (target: number, seconds: number, push?: number) => {
    const velocity = push ?? turn.getVelocity();
    travelRef.current?.stop();
    targetRef.current = target;
    dispatch({ phase: "turning", type: "phase" });
    travelRef.current = animate(turn, target, {
      ...(reducedMotion
        ? { duration: 0 }
        : { bounce, type: "spring" as const, velocity, visualDuration: seconds }),
      onComplete: () => {
        dispatch({ phase: "settled", type: "phase" });
      },
    });
  };

  const travelTo = (minute: number, seconds = EVENT_SECONDS) => {
    travel(turn.get() + shortestTurn(turn.get(), minute / 60), seconds);
  };

  const travelToEvent = (direction: Direction) => {
    const from = minuteAt(targetRef.current, 1);
    const target = eventAfter(events, from, direction);

    if (target) {
      const gap = wrapMinute((target.minute - from) * direction) || DAY_MINUTES;
      travel(roundHour(targetRef.current, 1) + (gap / 60) * direction, EVENT_SECONDS);
    }
  };

  const latestRef = useRef({ travelTo, travelToEvent });

  useEffect(() => {
    latestRef.current = { travelTo, travelToEvent };
  });

  useEffect(() => {
    if (value !== undefined && wrapMinute(value) !== reportedRef.current) {
      reportedRef.current = wrapMinute(value);
      latestRef.current.travelTo(value);
    }
  }, [value]);

  useEffect(() => {
    if (state.phase !== "settled") {
      return noop;
    }

    const timer = setTimeout(() => {
      dispatch({ phase: "rest", type: "phase" });
    }, SETTLED_DELAY);

    return () => {
      clearTimeout(timer);
    };
  }, [state.phase]);

  const touring = autoplay && !reducedMotion && !state.held && state.phase === "rest";

  useEffect(() => {
    if (!touring) {
      return noop;
    }

    const timer = setTimeout(
      () => {
        if (state.engaged) {
          dispatch({ type: "release" });
        } else {
          latestRef.current.travelToEvent(1);
        }
      },
      state.engaged ? IDLE_DELAY : pace * 1000,
    );

    return () => {
      clearTimeout(timer);
    };
  }, [pace, state.engaged, touring]);

  useEffect(
    () => () => {
      travelRef.current?.stop();
    },
    [],
  );

  const hold = (held: boolean) => {
    dispatch({ held, type: "hold" });
  };

  const surfaceHandlers = {
    onPointerCancel: (event: PointerEvent<HTMLElement>) => {
      if (gestureRef.current?.pointerId === event.pointerId) {
        gestureRef.current = null;
        hold(false);
        travel(restingHour(events, turn.get(), { detents, step }), 0.5);
      }
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || gestureRef.current) {
        return;
      }

      event.currentTarget.setPointerCapture(event.pointerId);
      travelRef.current?.stop();
      gestureRef.current = {
        moved: false,
        pointedHour: locate(event).pointedHour,
        pointerId: event.pointerId,
        raw: unseat(events, turn.get(), detents),
        x: event.clientX,
        y: event.clientY,
      };
      hold(true);
      dispatch({ phase: "turning", type: "phase" });
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const gesture = gestureRef.current;

      if (gesture?.pointerId !== event.pointerId) {
        return;
      }

      const { central, pointedHour } = locate(event);

      if (gesture.moved && !central) {
        gesture.raw += shortestTurn(gesture.pointedHour, pointedHour);
        turn.set(seat(events, gesture.raw, detents));
      }

      gesture.moved ||=
        Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > TAP_DISTANCE;
      gesture.pointedHour = pointedHour;
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const gesture = gestureRef.current;

      if (gesture?.pointerId !== event.pointerId) {
        return;
      }

      gestureRef.current = null;
      hold(false);
      const { central, pointedHour } = locate(event);

      if (gesture.moved || central) {
        const velocity = turn.getVelocity() * inertia;
        const landing = turn.get() + velocity * COAST_SECONDS;
        travel(restingHour(events, landing, { detents, step }), 0.6, velocity);

        return;
      }

      const landing = turn.get() + shortestTurn(turn.get(), pointedHour);
      travel(restingHour(events, landing, { detents, step }), 0.8);
    },
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const nudge = KEY_NUDGES.get(event.key);
    const jump = KEY_JUMPS.get(event.key) ?? (event.shiftKey ? nudge : undefined);

    if (jump === undefined && nudge === undefined) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    dispatch({ type: "engage" });

    if (jump !== undefined) {
      travelToEvent(jump);
    } else if (nudge !== undefined) {
      travel(roundHour(targetRef.current, step) + (step / 60) * nudge, 0.22);
    }
  };

  return {
    handleKeyDown,
    hold,
    minute: state.minute,
    open: state.phase !== "rest",
    sense: state.sense,
    surfaceHandlers,
    travelTo,
    turn,
  };
};
