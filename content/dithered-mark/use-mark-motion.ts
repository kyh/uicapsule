import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  animate,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import type { MotionValue } from "motion/react";

import { clamp, clampLight } from "./curve";
import type { Curve, Point } from "./curve";

export interface MarkMotion {
  ax: MotionValue<number>;
  ay: MotionValue<number>;
  bx: MotionValue<number>;
  by: MotionValue<number>;
  lightX: MotionValue<number>;
  lightY: MotionValue<number>;
}

export type HandleName = "a" | "b";

interface MotionOptions {
  autoPlay: boolean;
  curve: Curve;
  light: Point;
  mirror: boolean;
  speed: number;
}

const FOLLOW = { damping: 34, mass: 0.6, stiffness: 420 };
const BEND = { damping: 15, stiffness: 90, type: "spring" } as const;
const IDLE_MS = 3200;
const OPENING_MS = 1300;
const CURVE_EVERY = 4.6;

const TOUR_CURVES: readonly Curve[] = [
  [
    { x: 98, y: 32 },
    { x: 2, y: 68 },
  ],
  [
    { x: 28, y: 20 },
    { x: 72, y: 80 },
  ],
];

export const readCurve = ({ ax, ay, bx, by }: MarkMotion) => {
  const curve: Curve = [
    { x: ax.get(), y: ay.get() },
    { x: bx.get(), y: by.get() },
  ];

  return curve;
};

export const useMarkMotion = ({ autoPlay, curve, light, mirror, speed }: MotionOptions) => {
  const reduceMotion = useReducedMotion() === true;
  const targetX = useMotionValue(light.x);
  const targetY = useMotionValue(light.y);
  const lightX = useSpring(targetX, FOLLOW);
  const lightY = useSpring(targetY, FOLLOW);
  const ax = useMotionValue(curve[0].x);
  const ay = useMotionValue(curve[0].y);
  const bx = useMotionValue(curve[1].x);
  const by = useMotionValue(curve[1].y);

  const values = useMemo(
    () => ({ ax, ay, bx, by, lightX, lightY }),
    [ax, ay, bx, by, lightX, lightY],
  );

  const tour = useRef({ curveIndex: 0, dragging: false, phase: 0, resumeAt: 0 });
  const [first, second] = curve;

  const hold = useCallback((ms = IDLE_MS) => {
    tour.current.resumeAt = Math.max(tour.current.resumeAt, performance.now() + ms);
  }, []);

  const setDragging = useCallback(
    (dragging: boolean) => {
      tour.current.dragging = dragging;
      hold();
    },
    [hold],
  );

  const bendTo = useCallback(
    (next: Curve) => {
      const moves: [MotionValue<number>, number][] = [
        [ax, next[0].x],
        [ay, next[0].y],
        [bx, next[1].x],
        [by, next[1].y],
      ];

      for (const [value, to] of moves) {
        if (reduceMotion) {
          value.jump(to);
        } else {
          animate(value, to, BEND);
        }
      }
    },
    [ax, ay, bx, by, reduceMotion],
  );

  const moveLight = useCallback(
    (point: Point) => {
      const next = clampLight(point);

      targetX.set(next.x);
      targetY.set(next.y);

      if (reduceMotion) {
        lightX.jump(next.x);
        lightY.jump(next.y);
      }
    },
    [lightX, lightY, reduceMotion, targetX, targetY],
  );

  const throwLight = useCallback(() => {
    if (!reduceMotion) {
      moveLight({
        x: targetX.get() + lightX.getVelocity() * 0.14,
        y: targetY.get() + lightY.getVelocity() * 0.14,
      });
    }
  }, [lightX, lightY, moveLight, reduceMotion, targetX, targetY]);

  const moveHandle = useCallback(
    (name: HandleName, point: Point) => {
      const x = clamp(point.x, 0, 100);
      const y = clamp(point.y, 0, 100);

      const [own, other] =
        name === "a"
          ? [
              [ax, ay],
              [bx, by],
            ]
          : [
              [bx, by],
              [ax, ay],
            ];

      own?.[0]?.jump(x);
      own?.[1]?.jump(y);

      if (mirror) {
        other?.[0]?.jump(100 - x);
        other?.[1]?.jump(100 - y);
      }
    },
    [ax, ay, bx, by, mirror],
  );

  useEffect(() => {
    tour.current.phase = 0;
    tour.current.curveIndex = 0;
    hold(OPENING_MS);
    moveLight({ x: light.x, y: light.y });
  }, [hold, light.x, light.y, moveLight]);

  useEffect(() => {
    hold(OPENING_MS);
    bendTo([
      { x: first.x, y: first.y },
      { x: second.x, y: second.y },
    ]);
  }, [bendTo, first.x, first.y, hold, second.x, second.y]);

  useAnimationFrame((_, delta) => {
    const state = tour.current;

    if (!autoPlay || reduceMotion || state.dragging || performance.now() < state.resumeAt) {
      return;
    }

    const step = (Math.min(delta, 50) / 1000) * speed;
    const before = Math.floor(state.phase / CURVE_EVERY + 0.55);

    state.phase += step;

    const radius = 1.02 - 0.24 * (1 - Math.cos(state.phase * 0.62));
    const angle = -state.phase * 0.74;
    const ease = 1 - Math.exp(-step * 3.2);

    targetX.set(targetX.get() + (Math.cos(angle) * radius - targetX.get()) * ease);
    targetY.set(targetY.get() + (Math.sin(angle) * radius - targetY.get()) * ease);

    if (Math.floor(state.phase / CURVE_EVERY + 0.55) !== before) {
      const next = [...TOUR_CURVES, curve][state.curveIndex % (TOUR_CURVES.length + 1)];

      state.curveIndex += 1;

      if (next) {
        bendTo(next);
      }
    }
  });

  return {
    bendTo,
    hold,
    moveHandle,
    moveLight,
    nudgeLight: ({ x, y }: Point) => {
      moveLight({ x: targetX.get() + x, y: targetY.get() + y });
    },
    reset: () => {
      bendTo(curve);
    },
    resetLight: () => {
      moveLight(light);
    },
    setDragging,
    throwLight,
    values,
  };
};

export type MarkControls = ReturnType<typeof useMarkMotion>;
