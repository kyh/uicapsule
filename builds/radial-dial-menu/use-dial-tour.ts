"use client";

import { useEffect, useRef, useState } from "react";
import { animate } from "motion/react";

import type { DialSlot } from "./dial-geometry";
import type { DialCommands } from "./use-dial";

import { polar } from "./dial-geometry";

const IDLE_MS = 5000;
const FLICK_ARC = 34;

export interface TourDriver extends DialCommands {
  close: () => void;
  nextEntry: () => void;
  slots: readonly DialSlot[];
}

interface Beat {
  duration: number;
  end?: () => void;
  move?: (progress: number) => void;
}

/** Plays the dial through its own gestures until someone touches it, then again once they stop. */
export const useDialTour = (enabled: boolean, driver: TourDriver) => {
  const latest = useRef(driver);
  const idleTimer = useRef(0);
  const [resting, setResting] = useState(true);
  const playing = enabled && resting;

  useEffect(() => {
    latest.current = driver;
  });

  useEffect(
    () => () => {
      window.clearTimeout(idleTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!playing) {
      return () => null;
    }

    let round = 0;
    let turned = 0;
    let controls = animate(0, 1, { duration: 0 });

    const flick = () => {
      const { slots } = latest.current;
      const slot = slots[(4 + round) % slots.length];

      return slot
        ? [
            {
              duration: 0.62,
              move: (progress: number) => {
                const eased = 1 - (1 - progress) ** 3;
                latest.current.pull(polar(slot.angle - FLICK_ARC * (1 - eased), eased * 1.25));
              },
            },
            {
              duration: 0.22,
              end: () => {
                latest.current.release();
              },
            },
            {
              duration: 1.25,
              end: () => {
                latest.current.nextEntry();
              },
            },
            {
              duration: 1.35,
              end: () => {
                latest.current.close();
              },
            },
            { duration: 0.75 },
          ]
        : [];
    };

    const twist = () => {
      const { slots } = latest.current;
      const span = (360 / Math.max(slots.length, 6)) * 3;

      return [
        {
          duration: 1.7,
          move: (progress: number) => {
            const next = progress * span;
            latest.current.turnBy(next - turned);
            turned = next;
          },
        },
        {
          duration: 0.25,
          end: () => {
            turned = 0;
            latest.current.release();
          },
        },
        {
          duration: 1.9,
          end: () => {
            latest.current.close();
          },
        },
        { duration: 0.75 },
      ];
    };

    const play = (beats: Beat[]) => {
      const [beat, ...rest] = beats;

      if (!beat) {
        round += 1;
        play([...flick(), ...twist()]);

        return;
      }

      controls = animate(0, 1, {
        duration: beat.duration,
        ease: "linear",
        onComplete: () => {
          beat.end?.();
          play(rest);
        },
        onUpdate: beat.move,
      });
    };

    play([{ duration: 0.7 }, ...flick(), ...twist()]);

    return () => {
      controls.stop();
      latest.current.cancel();
    };
  }, [playing]);

  return () => {
    window.clearTimeout(idleTimer.current);
    setResting(false);
    idleTimer.current = window.setTimeout(() => {
      setResting(true);
    }, IDLE_MS);
  };
};
