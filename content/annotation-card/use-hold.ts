import { useCallback, useEffect, useRef, useState } from "react";
import { animate, useMotionValue } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";

interface HoldOptions {
  done: boolean;
  holdTime: number;
  onHeld: () => void;
}

const isPressKey = (key: string) => key === " " || key === "Enter";

export const useHold = ({ done, holdTime, onHeld }: HoldOptions) => {
  const progress = useMotionValue(done ? 1 : 0);
  const playbackRef = useRef<AnimationPlaybackControls>(null);
  const heldRef = useRef(onHeld);
  const pressedRef = useRef(false);
  const [holding, setHolding] = useState(false);

  useEffect(() => {
    heldRef.current = onHeld;
  }, [onHeld]);

  useEffect(() => {
    pressedRef.current = false;
    playbackRef.current?.stop();
    playbackRef.current = animate(progress, done ? 1 : 0, {
      bounce: 0,
      type: "spring",
      visualDuration: 0.5,
    });
  }, [done, progress]);

  useEffect(
    () => () => {
      playbackRef.current?.stop();
    },
    [],
  );

  const press = useCallback(() => {
    if (pressedRef.current || done) {
      return;
    }

    pressedRef.current = true;
    setHolding(true);
    playbackRef.current?.stop();
    playbackRef.current = animate(progress, 1, {
      duration: holdTime * (1 - progress.get()),
      ease: "linear",
      onComplete: () => {
        setHolding(false);
        heldRef.current();
      },
    });
  }, [done, holdTime, progress]);

  const release = useCallback(() => {
    if (!pressedRef.current) {
      return;
    }

    pressedRef.current = false;
    setHolding(false);

    if (progress.get() < 1) {
      playbackRef.current?.stop();
      playbackRef.current = animate(progress, 0, {
        bounce: 0,
        type: "spring",
        visualDuration: 0.45,
      });
    }
  }, [progress]);

  const holdProps = {
    onBlur: release,
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      const isAssistive = event.detail === 0 && !pressedRef.current && progress.get() === 0;

      if (isAssistive) {
        heldRef.current();
      }
    },
    onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isPressKey(event.key)) {
        event.preventDefault();
        press();
      }
    },
    onKeyUp: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isPressKey(event.key)) {
        event.preventDefault();
        release();
      }
    },
    onPointerCancel: release,
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button === 0) {
        event.currentTarget.setPointerCapture(event.pointerId);
        press();
      }
    },
    onPointerUp: release,
  };

  return { holdProps, holding, press, progress, release };
};
