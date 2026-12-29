import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent, RefObject } from "react";
import { animate, useInView, useMotionValue, useReducedMotion } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

import { clamp, REST } from "./dither";

const IDLE_MS = 6500;
const FIRST_MS = 1500;
const SETTLE_MS = 700;
const LEAVE_MS = 1800;
const DETENT = 0.07;
const CONTROLS = "a, button, input, [data-slot=tuning-strip]";

export interface TunerOptions {
  autoTune: boolean;
  /** Where the page sits when nobody is tuning it. */
  rest: number;
  surface: RefObject<HTMLElement | null>;
  tuneSpeed: number;
}

interface Pull {
  live: boolean;
  noise: number;
  shift: number;
  trail: { at: number; x: number }[];
  width: number;
  x: number;
}

export const useTuner = ({ autoTune, rest, surface, tuneSpeed }: TunerOptions) => {
  const calm = useReducedMotion() ?? false;
  const noise = useMotionValue(rest);
  const shift = useMotionValue(0);
  const inView = useInView(surface, { amount: 0.45, initial: true });
  const running = useRef<AnimationPlaybackControls[]>([]);
  const wake = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pull = useRef<Pull | null>(null);

  const stop = useCallback(() => {
    for (const playing of running.current) {
      playing.stop();
    }

    running.current = [];
    clearTimeout(wake.current);
  }, []);

  const play = useCallback((...next: AnimationPlaybackControls[]) => {
    running.current.push(...next);
  }, []);

  const tour = useCallback(
    (delay: number) => {
      clearTimeout(wake.current);

      if (!autoTune || calm) {
        return;
      }

      wake.current = setTimeout(() => {
        play(animate(noise, rest, { duration: SETTLE_MS / 1000 }));
        wake.current = setTimeout(() => {
          play(
            animate(noise, [rest, 0, 0, 1, 1, rest, rest], {
              duration: 12 / tuneSpeed,
              ease: ["easeInOut", "linear", "easeInOut", "linear", "easeInOut", "linear"],
              repeat: Number.POSITIVE_INFINITY,
              times: [0, 0.16, 0.3, 0.5, 0.6, 0.76, 1],
            }),
          );
        }, SETTLE_MS);
      }, delay);
    },
    [autoTune, calm, noise, play, rest, tuneSpeed],
  );

  useEffect(() => {
    const settleBack = () => {
      play(animate(noise, rest, { duration: calm ? 0 : 0.9 }));
    };

    if (inView) {
      settleBack();
      tour(FIRST_MS);
    } else {
      wake.current = setTimeout(settleBack, LEAVE_MS);
    }

    return stop;
  }, [calm, inView, noise, play, rest, stop, tour]);

  const settle = useCallback(
    (from: number, drift: number) => {
      const detent = [0, REST, 1].find((stopAt) => Math.abs(stopAt - from) < DETENT);

      if (detent !== undefined) {
        play(
          animate(
            noise,
            detent,
            calm ? { duration: 0 } : { bounce: 0, type: "spring", visualDuration: 0.35 },
          ),
        );
      }

      if (!calm && Math.abs(drift) > 40) {
        play(animate(shift, shift.get(), { timeConstant: 380, type: "inertia", velocity: drift }));
      }

      tour(IDLE_MS);
    },
    [calm, noise, play, shift, tour],
  );

  const tune = useCallback(
    (value: number) => {
      stop();
      noise.set(clamp(value, 0, 1));
      tour(IDLE_MS);
    },
    [noise, stop, tour],
  );

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const onControl = event.target instanceof Element && event.target.closest(CONTROLS) !== null;

    if (event.button !== 0 || onControl) {
      return;
    }

    stop();
    pull.current = {
      live: false,
      noise: noise.get(),
      shift: shift.get(),
      trail: [{ at: event.timeStamp, x: event.clientX }],
      width: event.currentTarget.clientWidth,
      x: event.clientX,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const held = pull.current;

    if (!held) {
      return;
    }

    const moved = event.clientX - held.x;

    if (!held.live && Math.abs(moved) > 4) {
      held.live = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.toggleAttribute("data-tuning", true);
    }

    if (held.live) {
      held.trail = [...held.trail.slice(-6), { at: event.timeStamp, x: event.clientX }];
      noise.set(clamp(held.noise + moved / Math.max(320, held.width * 0.62), 0, 1));
      shift.set(held.shift + moved);
    }
  };

  const release = (event: PointerEvent<HTMLElement>) => {
    const held = pull.current;

    if (!held) {
      return;
    }

    pull.current = null;
    event.currentTarget.toggleAttribute("data-tuning", false);
    const [first] = held.trail;
    const last = held.trail.at(-1);
    const span = first && last && event.timeStamp - last.at < 60 ? last.at - first.at : 0;
    settle(noise.get(), first && last && span > 0 ? ((last.x - first.x) / span) * 1000 : 0);
  };

  return {
    bind: {
      onLostPointerCapture: release,
      onPointerCancel: release,
      onPointerDown,
      onPointerMove,
      onPointerUp: release,
    },
    noise,
    shift,
    tune,
  };
};
