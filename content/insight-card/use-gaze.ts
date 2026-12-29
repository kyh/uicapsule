import { useCallback, useEffect, useRef } from "react";
import { animate, useMotionValue, useSpring } from "motion/react";

import type { Box, CardLayout } from "./use-boxes";

const SACCADE = { bounce: 0, visualDuration: 0.16 } as const;
const HEAD = { bounce: 0, visualDuration: 0.22 } as const;
const LID = { bounce: 0.18, type: "spring", visualDuration: 0.4 } as const;
const REACH_X = 3.9;
const REACH_Y = 2.3;
const BLINK_MIN = 2600;
const BLINK_SPAN = 3200;

export interface Point {
  x: number;
  y: number;
}

export const centerOf = (box: Box) => ({
  x: box.left + box.width / 2,
  y: box.top + box.height / 2,
});

interface GazeOptions {
  isOpen: boolean;
  layout: CardLayout;
  reduced: boolean;
}

export const useGaze = ({ isOpen, layout, reduced }: GazeOptions) => {
  const lid = useMotionValue(reduced ? 1 : 0);
  const lookX = useSpring(0, SACCADE);
  const lookY = useSpring(0, SACCADE);
  const focus = useSpring(1, { bounce: 0.3, visualDuration: 0.3 });
  const headX = useSpring(0, HEAD);
  const headY = useSpring(0, HEAD);
  const layoutRef = useRef(layout);

  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  useEffect(() => {
    if (reduced) {
      lid.jump(isOpen ? 1 : 0);

      return () => null;
    }

    const playback = animate(lid, isOpen ? 1 : 0, LID);
    let timer = 0;

    const blinkLater = () => {
      timer = window.setTimeout(
        () => {
          animate(lid, [lid.get(), 0.04, 1], { duration: 0.24, ease: "easeInOut" });
          blinkLater();
        },
        BLINK_MIN + Math.random() * BLINK_SPAN,
      );
    };

    if (isOpen) {
      blinkLater();
    }

    return () => {
      playback.stop();
      window.clearTimeout(timer);
    };
  }, [isOpen, lid, reduced]);

  const lookAt = useCallback(
    (point: Point | null) => {
      const { em, eye } = layoutRef.current;

      if (!eye || !point) {
        lookX.set(0);
        lookY.set(0);

        return;
      }

      const from = centerOf(eye);
      const dx = (point.x - from.x) / em;
      const dy = (point.y - from.y) / em;

      lookX.set(REACH_X * Math.tanh(dx / 7));
      lookY.set(REACH_Y * Math.tanh(dy / 5));
    },
    [lookX, lookY],
  );

  const moveHead = useCallback(
    (point: Point, isJump: boolean) => {
      if (isJump) {
        headX.jump(point.x);
        headY.jump(point.y);
      } else {
        headX.set(point.x);
        headY.set(point.y);
      }
    },
    [headX, headY],
  );

  return { focus, headX, headY, lid, lookAt, lookX, lookY, moveHead };
};
