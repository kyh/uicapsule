"use client";

import type { ReactNode, RefObject } from "react";
import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import type { MotionValue } from "motion/react";
import { animate, useMotionValue, useReducedMotion } from "motion/react";

export interface IconPhysicsProps {
  /** 0 stops dead, 1 barely stops at all. */
  bounce?: number;
  /** How hard every kick lands; 1 is the drawn default. */
  energy?: number;
  /** Playback rate of the springs and the pauses between beats. */
  speed?: number;
}

const PhysicsContext = createContext<Required<IconPhysicsProps>>({
  bounce: 0.66,
  energy: 1,
  speed: 1,
});

export const IconPhysics = ({
  bounce = 0.66,
  children,
  energy = 1,
  speed = 1,
}: IconPhysicsProps & { children: ReactNode }) => {
  const physics = useMemo(() => ({ bounce, energy, speed }), [bounce, energy, speed]);

  return <PhysicsContext value={physics}>{children}</PhysicsContext>;
};

interface SpringOptions {
  stiffness?: number;
  /** Multiplies the damping, for parts that should ring less than the rest. */
  weight?: number;
}

/** Springs that start from wherever the value is, at whatever speed it was already going. */
export const useSprings = () => {
  const { bounce, energy, speed } = useContext(PhysicsContext);
  const isStill = useReducedMotion() ?? false;

  return useMemo(() => {
    const run = (
      value: MotionValue<number>,
      target: number,
      push: number,
      options: SpringOptions,
    ) => {
      if (isStill) {
        value.jump(target);

        return;
      }

      const stiffness = (options.stiffness ?? 340) * speed * speed;

      animate(value, target, {
        damping: 2 * Math.sqrt(stiffness) * Math.max(0.06, 1 - bounce) * (options.weight ?? 1),
        restDelta: 0.002,
        restSpeed: 0.02,
        stiffness,
        type: "spring",
        velocity: value.getVelocity() + push * energy * speed,
      });
    };

    return {
      energy,
      isStill,
      kick: (value: MotionValue<number>, push: number, rest = 0, options: SpringOptions = {}) => {
        run(value, rest, push, options);
      },
      speed,
      to: (value: MotionValue<number>, target: number, options: SpringOptions = {}) => {
        run(value, target, 0, options);
      },
    };
  }, [bounce, energy, isStill, speed]);
};

export type Springs = ReturnType<typeof useSprings>;

/** What a drawing knows about the button around it. */
export interface Act {
  /** Hovered or keyboard focused. */
  isAwake: boolean;
  /** Under a finger, right now. */
  isHeld: boolean;
  /** Toggled on. */
  isOn: boolean;
  /** Goes up by one for every performance. */
  beat: number;
}

type At = (ms: number, step: () => void) => void;

/** Plays `perform` once per beat. Steps still waiting are dropped when the next beat starts. */
export const useBeat = (
  { beat }: Act,
  perform: (springs: Springs, at: At, beat: number) => void,
) => {
  const springs = useSprings();
  const latest = useRef({ perform, springs });

  useEffect(() => {
    latest.current = { perform, springs };
  });

  useEffect(() => {
    const timers: number[] = [];
    const { current } = latest;

    if (beat > 0 && !current.springs.isStill) {
      current.perform(
        current.springs,
        (ms, step) => {
          timers.push(window.setTimeout(step, ms / current.springs.speed));
        },
        beat,
      );
    }

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [beat]);
};

/** A value that springs to `target` whenever it changes. */
export const usePose = (target: number, options: SpringOptions = {}) => {
  const value = useMotionValue(target);
  const { to } = useSprings();
  const { stiffness, weight } = options;

  useEffect(() => {
    to(value, target, { stiffness, weight });
  }, [stiffness, target, to, value, weight]);

  return value;
};

interface ActState {
  beat: number;
  isFocused: boolean;
  isHeld: boolean;
  isHovered: boolean;
}

interface ActAction {
  type: "beat" | "press" | "release" | "leave" | "blur" | "enter" | "focus";
}

const reduce = (state: ActState, { type }: ActAction) => {
  switch (type) {
    case "beat": {
      return { ...state, beat: state.beat + 1 };
    }

    case "blur": {
      return { ...state, isFocused: false, isHeld: false };
    }

    case "enter": {
      return { ...state, beat: state.beat + 1, isHovered: true };
    }

    case "focus": {
      return { ...state, beat: state.beat + 1, isFocused: true };
    }

    case "leave": {
      return { ...state, isHeld: false, isHovered: false };
    }

    case "press": {
      return { ...state, isHeld: true };
    }

    case "release": {
      return state.isHeld ? { ...state, beat: state.beat + 1, isHeld: false } : state;
    }

    default: {
      return state;
    }
  }
};

const BEAT_MS = 1500;

const isTrigger = (event: KeyboardEvent) => event.key === " " || event.key === "Enter";

/** Turns a button's pointer, focus and keys into an act for the drawing inside it. */
export const useAct = (
  button: RefObject<HTMLButtonElement | null>,
  { cue, cueDelay, onCue }: { cue: number; cueDelay: number; onCue?: () => void },
) => {
  const { speed } = useContext(PhysicsContext);

  const [state, dispatch] = useReducer(reduce, {
    beat: 0,
    isFocused: false,
    isHeld: false,
    isHovered: false,
  });

  const isAwake = state.isHovered || state.isFocused;
  const answer = useRef(onCue);

  useEffect(() => {
    answer.current = onCue;
  });

  useEffect(() => {
    const element = button.current;
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };

    element?.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType !== "touch") {
          dispatch({ type: "enter" });
        }
      },
      options,
    );
    element?.addEventListener(
      "pointerleave",
      () => {
        dispatch({ type: "leave" });
      },
      options,
    );
    element?.addEventListener(
      "pointerdown",
      () => {
        dispatch({ type: "press" });
      },
      options,
    );
    element?.addEventListener(
      "pointerup",
      () => {
        dispatch({ type: "release" });
      },
      options,
    );
    element?.addEventListener(
      "pointercancel",
      () => {
        dispatch({ type: "leave" });
      },
      options,
    );
    element?.addEventListener(
      "focus",
      () => {
        if (element.matches(":focus-visible")) {
          dispatch({ type: "focus" });
        }
      },
      options,
    );
    element?.addEventListener(
      "blur",
      () => {
        dispatch({ type: "blur" });
      },
      options,
    );
    element?.addEventListener(
      "keydown",
      (event) => {
        if (isTrigger(event) && !event.repeat) {
          dispatch({ type: "press" });
        }
      },
      options,
    );
    element?.addEventListener(
      "keyup",
      (event) => {
        if (isTrigger(event)) {
          dispatch({ type: "release" });
        }
      },
      options,
    );

    return () => {
      listeners.abort();
    };
  }, [button]);

  useEffect(() => {
    const timer =
      isAwake && !state.isHeld
        ? window.setInterval(() => {
            dispatch({ type: "beat" });
          }, BEAT_MS / speed)
        : 0;

    return () => {
      window.clearInterval(timer);
    };
  }, [isAwake, speed, state.isHeld]);

  useEffect(() => {
    const timer =
      cue > 0
        ? window.setTimeout(() => {
            dispatch({ type: "beat" });
            answer.current?.();
          }, cueDelay)
        : 0;

    return () => {
      window.clearTimeout(timer);
    };
  }, [cue, cueDelay]);

  return { beat: state.beat, isAwake, isHeld: state.isHeld };
};
