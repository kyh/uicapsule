import { useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { animate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

const SPRING = { damping: 18, mass: 1, stiffness: 70 };

interface TiltOptions {
  restAngle: number;
  sway: boolean;
  tilt: number;
}

export const useTilt = ({ restAngle, sway, tilt }: TiltOptions) => {
  const still = useReducedMotion() ?? false;
  const held = useRef(false);
  const idle = useRef<AnimationPlaybackControls | null>(null);
  const aimX = useMotionValue(0);
  const aimY = useMotionValue(0);
  const x = useSpring(aimX, SPRING);
  const y = useSpring(aimY, SPRING);
  const rotateY = useTransform(x, (value) => restAngle + value * tilt);
  const rotateX = useTransform(y, (value) => 5 - value * tilt * 0.35);

  const aim = (clientX: number, clientY: number) => {
    if (held.current) {
      return;
    }

    idle.current?.stop();
    aimX.set((clientX / window.innerWidth) * 2 - 1);
    aimY.set((clientY / window.innerHeight) * 2 - 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "mouse" && !held.current && !still) {
          idle.current?.stop();
          aimX.set((event.clientX / window.innerWidth) * 2 - 1);
          aimY.set((event.clientY / window.innerHeight) * 2 - 1);
        }
      },
      { passive: true, signal },
    );

    return () => {
      controller.abort();
    };
  }, [aimX, aimY, still]);

  useEffect(() => {
    const controls =
      sway && !still
        ? animate(aimX, [0, 0.55, -0.4, 0], {
            duration: 16,
            ease: "easeInOut",
            repeat: Infinity,
          })
        : null;

    idle.current = controls;

    return () => {
      controls?.stop();
      aimX.set(0);
    };
  }, [aimX, still, sway]);

  return {
    hold: (value: boolean) => {
      held.current = value;

      if (value) {
        idle.current?.stop();
        aimX.set(x.get());
        aimY.set(y.get());
      }
    },
    rotateX,
    rotateY,
    touch: {
      onPointerCancel: () => {
        aimX.set(0);
        aimY.set(0);
      },
      onPointerMove: (event: ReactPointerEvent) => {
        if (event.pointerType !== "mouse" && !still) {
          aim(event.clientX, event.clientY);
        }
      },
      onPointerUp: (event: ReactPointerEvent) => {
        if (event.pointerType !== "mouse" && !still) {
          aimX.set(0);
          aimY.set(0);
        }
      },
    },
  };
};
