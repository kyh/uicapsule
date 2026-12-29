"use client";

import { useEffect } from "react";
import type { RefObject } from "react";
import { useReducedMotion, useSpring } from "motion/react";
import type { MotionValue } from "motion/react";

const LOOK = { damping: 22, mass: 0.5, stiffness: 260 };
const REACH = 260;
const IDLE = 2600;

export interface Gaze {
  /** Where the eye looks, from -1 to 1 on each axis. */
  x: MotionValue<number>;
  y: MotionValue<number>;
}

export const useGaze = (target: RefObject<HTMLElement | null>, isWandering: boolean) => {
  const reduced = useReducedMotion() === true;
  const x = useSpring(0, LOOK);
  const y = useSpring(0, LOOK);

  useEffect(() => {
    let seen = 0;
    let timer: ReturnType<typeof setTimeout>;

    const look = (event: PointerEvent) => {
      const box = target.current?.getBoundingClientRect();

      if (box) {
        const dx = event.clientX - box.left - box.width / 2;
        const dy = event.clientY - box.top - box.height * 0.4536;
        const far = Math.max(REACH, Math.hypot(dx, dy));
        seen = event.timeStamp;
        x.set(dx / far);
        y.set(dy / far);
      }
    };

    const wander = () => {
      if (!document.hidden && performance.now() - seen > IDLE) {
        const angle = Math.random() * Math.PI * 2;
        const far = Math.random() < 0.3 ? 0 : 0.9;
        x.set(Math.cos(angle) * far);
        y.set(Math.sin(angle) * far);
      }

      timer = setTimeout(wander, 700 + Math.random() * 1300);
    };

    window.addEventListener("pointermove", look, { passive: true });
    window.addEventListener("pointerdown", look, { passive: true });

    if (isWandering && !reduced) {
      timer = setTimeout(wander, 1800);
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", look);
      window.removeEventListener("pointerdown", look);
    };
  }, [isWandering, reduced, target, x, y]);

  const gaze: Gaze = { x, y };

  return gaze;
};
