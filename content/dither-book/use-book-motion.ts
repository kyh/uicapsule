import { useCallback, useEffect, useReducer, useRef } from "react";
import {
  animate,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";

import { clamp, nearestTurn, OPEN_ANGLE, pullAngle, READING, REST } from "./book-pose";

export interface BookMotionOptions {
  autoPlay: boolean;
  /** Seconds a thrown book keeps turning. */
  inertia: number;
  /** Degrees the book turns per pixel dragged. */
  sensitivity: number;
}

const TURN = { damping: 20, mass: 1.1, stiffness: 74, type: "spring" } as const;
const SWING = { damping: 17, mass: 1, stiffness: 62, type: "spring" } as const;
const IDLE_MS = 4500;

const FLICK_MS = 90;

const MAX_SPIN = 1400;
const SWAY = 3.2;
const PITCH_LIMIT = 42;

type TourStep = "back" | "close" | "front" | "open" | "restart";

const TOUR: readonly { at: number; step: TourStep }[] = [
  { at: 2.6, step: "open" },
  { at: 6.2, step: "close" },
  { at: 8.2, step: "back" },
  { at: 10.8, step: "front" },
  { at: 12.8, step: "restart" },
];

type Grip = "cover" | "none" | "turn";

interface BookState {
  grip: Grip;
  open: boolean;
}

type BookAction = { grip: Grip; type: "grip" } | { open: boolean; type: "open" };

const reduceBook = (state: BookState, action: BookAction) =>
  action.type === "grip" ? { ...state, grip: action.grip } : { ...state, open: action.open };

export const useBookMotion = ({ autoPlay, inertia, sensitivity }: BookMotionOptions) => {
  const reduceMotion = useReducedMotion() === true;
  const [state, dispatch] = useReducer(reduceBook, { grip: "none", open: false });
  const yaw = useMotionValue(REST.yaw);
  const pitch = useMotionValue(REST.pitch);
  const swing = useMotionValue(0);
  const hint = useSpring(0, { damping: 16, stiffness: 160 });
  const sway = useMotionValue(0);
  const calm = useSpring(0, { damping: 30, stiffness: 60 });
  const cover = useTransform(() => clamp(Math.max(swing.get(), hint.get()), -4, 178));
  const turned = useTransform(() => yaw.get() + sway.get() * calm.get());
  const tour = useRef({ busy: false, clock: 0, index: 0, resumeAt: 0, sway: 0 });
  const isOpen = useRef(false);
  const flick = useRef({ at: 0, pitch: 0, yaw: 0 });

  const settle = useCallback(
    (value: typeof yaw, to: number, spring: typeof SWING | typeof TURN, velocity?: number) => {
      if (reduceMotion) {
        value.jump(to);
      } else {
        animate(value, to, velocity === undefined ? spring : { ...spring, velocity });
      }
    },
    [reduceMotion],
  );

  const pose = useCallback(
    (target: typeof REST) => {
      settle(yaw, nearestTurn(target.yaw, yaw.get()), TURN);
      settle(pitch, target.pitch, TURN);
    },
    [pitch, settle, yaw],
  );

  const setOpen = useCallback(
    (open: boolean, velocity?: number) => {
      isOpen.current = open;
      dispatch({ open, type: "open" });
      hint.set(0);
      settle(swing, open ? OPEN_ANGLE : 0, SWING, velocity);
      pose(open ? READING : REST);
    },
    [hint, pose, settle, swing],
  );

  const hold = useCallback(
    (busy: boolean) => {
      tour.current.busy = busy;
      tour.current.clock = 0;
      tour.current.index = 0;
      tour.current.resumeAt = performance.now() + IDLE_MS;
      calm.set(0);
    },
    [calm],
  );

  useEffect(() => {
    if (!autoPlay) {
      calm.set(0);
    }
  }, [autoPlay, calm]);

  useAnimationFrame((time, delta) => {
    const plan = tour.current;

    if (!autoPlay || reduceMotion || plan.busy || time < 0 || performance.now() < plan.resumeAt) {
      return;
    }

    calm.set(1);
    plan.sway += Math.min(delta, 50) / 1000;
    plan.clock += Math.min(delta, 50) / 1000;
    sway.set(Math.sin(plan.sway * 1.1) * SWAY);

    const next = TOUR[plan.index];

    if (!next || plan.clock < next.at) {
      return;
    }

    plan.index += 1;

    if (next.step === "open" || next.step === "close") {
      setOpen(next.step === "open");
    } else if (next.step === "restart") {
      plan.clock = 0;
      plan.index = 0;
    } else {
      settle(yaw, yaw.get() + 180, TURN);
    }
  });

  return {
    cover,
    grip: state.grip,
    hint: (lifted: boolean) => {
      if (!isOpen.current) {
        hint.set(lifted && !reduceMotion ? 9 : 0);
      }
    },
    hold,
    open: state.open,
    pitch,
    pull: {
      end: (tapped: boolean) => {
        const speed = swing.getVelocity();
        const settled = Math.abs(speed) > 160 ? speed > 0 : swing.get() > OPEN_ANGLE / 2;

        dispatch({ grip: "none", type: "grip" });
        hold(false);
        setOpen(tapped ? !isOpen.current : settled, speed);
      },
      move: (from: number, travel: number) => {
        swing.set(pullAngle(from, travel));
      },
      start: () => {
        const from = cover.get();

        hold(true);
        dispatch({ grip: "cover", type: "grip" });
        swing.jump(from);
        hint.jump(0);
        pose(READING);

        return from;
      },
    },
    rest: () => {
      hold(false);
      pose(isOpen.current ? READING : REST);
    },
    setOpen,
    touring: () => calm.get() > 0.5,
    turn: {
      by: (yawStep: number, pitchStep: number) => {
        hold(false);
        settle(yaw, yaw.get() + yawStep, TURN);
        settle(pitch, clamp(pitch.get() + pitchStep, -PITCH_LIMIT, PITCH_LIMIT), TURN);
      },
      end: () => {
        dispatch({ grip: "none", type: "grip" });
        hold(false);

        if (reduceMotion || inertia === 0) {
          return;
        }

        const glide = {
          power: inertia * 0.5,
          timeConstant: inertia * 400,
          type: "inertia",
        } as const;

        const fresh = performance.now() - flick.current.at < FLICK_MS;

        animate(yaw, yaw.get() + 1, { ...glide, velocity: fresh ? flick.current.yaw : 0 });
        animate(pitch, pitch.get() + 1, {
          ...glide,
          bounceDamping: 30,
          bounceStiffness: 220,
          max: PITCH_LIMIT,
          min: -PITCH_LIMIT,
          velocity: fresh ? flick.current.pitch : 0,
        });
      },
      move: (dx: number, dy: number) => {
        const now = performance.now();
        const seconds = clamp((now - flick.current.at) / 1000, 0.004, 0.1);

        const blend = (old: number, pixels: number) =>
          old * 0.4 + ((pixels * sensitivity) / seconds) * 0.6;

        flick.current = {
          at: now,
          pitch: clamp(blend(flick.current.pitch, -dy), -MAX_SPIN, MAX_SPIN),
          yaw: clamp(blend(flick.current.yaw, dx), -MAX_SPIN, MAX_SPIN),
        };

        const lean = pitch.get() - dy * sensitivity;

        yaw.set(yaw.get() + dx * sensitivity);
        pitch.set(Math.abs(lean) > PITCH_LIMIT ? pitch.get() - dy * sensitivity * 0.25 : lean);
      },
      start: () => {
        hold(true);
        dispatch({ grip: "turn", type: "grip" });
        flick.current = { at: performance.now(), pitch: 0, yaw: 0 };
        yaw.stop();
        pitch.stop();
      },
    },
    turned,
  };
};

export type BookMotion = ReturnType<typeof useBookMotion>;
