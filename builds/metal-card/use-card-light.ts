import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { animate, useMotionValue, useSpring, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

const TILT_SPRING = { damping: 22, mass: 0.7, stiffness: 150 } as const;
const FLIP_SPRING = { bounce: 0.18, visualDuration: 0.6 } as const;
const IDLE_MS = 1600;

const wrapDegrees = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;

const clampUnit = (value: number) => Math.max(-1, Math.min(1, value));

interface CardLightOptions {
  drift: boolean;
  flipped: boolean;
  isReduced: boolean;
  revealed: boolean;
  sceneRef: RefObject<HTMLElement | null>;
  tilt: number;
}

const useSheen = (
  yaw: MotionValue<number>,
  pitch: MotionValue<number>,
  sweep: MotionValue<number>,
  facing: number,
) =>
  useTransform(() => {
    const angle = wrapDegrees(yaw.get() - facing);

    return `${String(26 - angle * 4.4 + pitch.get() * 1.6 + sweep.get())}cqw`;
  });

export const useCardLight = ({
  drift,
  flipped,
  isReduced,
  revealed,
  sceneRef,
  tilt,
}: CardLightOptions) => {
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const flip = useSpring(flipped ? 180 : 0, FLIP_SPRING);
  const press = useSpring(1, { bounce: 0, visualDuration: 0.16 });
  const sweep = useMotionValue(0);
  const target = useRef(flipped ? 180 : 0);
  const direction = useRef(1);
  const wasRevealed = useRef(revealed);

  const rawYaw = useTransform(() => pointerX.get() * tilt);
  const rawPitch = useTransform(() => pointerY.get() * -tilt);
  const tiltYaw = useSpring(rawYaw, TILT_SPRING);
  const pitch = useSpring(rawPitch, TILT_SPRING);
  const yaw = useTransform(() => flip.get() + tiltYaw.get());

  const scale = useTransform(
    () => press.get() * (1 + 0.05 * Math.abs(Math.sin((flip.get() * Math.PI) / 180))),
  );

  const frontSheen = useSheen(yaw, pitch, sweep, 0);
  const backSheen = useSheen(yaw, pitch, sweep, 180);

  useEffect(() => {
    if ((Math.abs(target.current / 180) % 2 === 1) !== flipped) {
      target.current += 180 * direction.current;
    }

    if (isReduced) {
      flip.jump(target.current);
    } else {
      flip.set(target.current);
    }
  }, [flip, flipped, isReduced]);

  useEffect(() => {
    const isOpening = revealed && !wasRevealed.current;

    wasRevealed.current = revealed;

    if (!isOpening || isReduced) {
      return () => null;
    }

    const playback = animate(sweep, [0, -110, 120, 0], {
      duration: 1.15,
      ease: ["easeIn", "easeInOut", "easeOut"],
      times: [0, 0.12, 0.72, 1],
    });

    return () => {
      playback.stop();
      sweep.set(0);
    };
  }, [isReduced, revealed, sweep]);

  useEffect(() => {
    if (isReduced) {
      return () => null;
    }

    let frame = 0;
    let lastInput = -IDLE_MS;

    const follow = (event: PointerEvent) => {
      const rect = sceneRef.current?.getBoundingClientRect();

      if (rect) {
        lastInput = performance.now();
        pointerX.set(
          clampUnit((event.clientX - rect.left - rect.width / 2) / (window.innerWidth / 2)),
        );
        pointerY.set(
          clampUnit((event.clientY - rect.top - rect.height / 2) / (window.innerHeight / 2)),
        );
      }
    };

    const level = () => {
      pointerX.set(0);
      pointerY.set(0);
    };

    const wander = (now: number) => {
      if (now - lastInput > IDLE_MS) {
        pointerX.set(Math.sin(now * 0.0011) * 0.72);
        pointerY.set(Math.sin(now * 0.00157 + 0.8) * 0.5);
      }

      frame = requestAnimationFrame(wander);
    };

    window.addEventListener("pointermove", follow, { passive: true });
    document.documentElement.addEventListener("pointerleave", level);

    if (drift) {
      frame = requestAnimationFrame(wander);
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", level);
      level();
    };
  }, [drift, isReduced, pointerX, pointerY, sceneRef]);

  return {
    backSheen,
    frontSheen,
    pitch,
    scale,
    setPressed: (isPressed: boolean) => {
      press.set(isPressed && !isReduced ? 0.975 : 1);
    },
    turnToward: (side: number) => {
      direction.current = side;
    },
    yaw,
  };
};
