import { useCallback, useEffect, useRef, useState } from "react";
import { animate, useMotionValue } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";

const WAKE = 0.45;
const SKIP = 0.4;

export type ReadingPhase = "asleep" | "reading" | "read";

interface ReadingOptions {
  initial: ReadingPhase;
  readTime: number;
  reduced: boolean;
  onRead?: () => void;
}

export const useReading = ({ initial, readTime, reduced, onRead }: ReadingOptions) => {
  const clock = useMotionValue(initial === "read" ? 1 : 0);
  const [phase, setPhase] = useState(initial);
  const playbackRef = useRef<AnimationPlaybackControls>(null);
  const onReadRef = useRef(onRead);

  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const finish = useCallback(() => {
    setPhase("read");
    onReadRef.current?.();
  }, []);

  const start = useCallback(() => {
    playbackRef.current?.stop();

    if (reduced) {
      clock.jump(1);
      finish();

      return;
    }

    clock.jump(0);
    setPhase("reading");
    playbackRef.current = animate(clock, 1, {
      delay: WAKE,
      duration: readTime,
      ease: "linear",
      onComplete: finish,
    });
  }, [clock, finish, readTime, reduced]);

  const skip = useCallback(() => {
    playbackRef.current?.stop();
    playbackRef.current = animate(clock, 1, {
      duration: reduced ? 0 : SKIP,
      ease: "easeOut",
      onComplete: finish,
    });
  }, [clock, finish, reduced]);

  const sleep = useCallback(() => {
    playbackRef.current?.stop();
    setPhase("asleep");
    playbackRef.current = animate(clock, 0, { duration: reduced ? 0 : 0.5, ease: "easeInOut" });
  }, [clock, reduced]);

  useEffect(
    () => () => {
      playbackRef.current?.stop();
    },
    [],
  );

  return { clock, phase, skip, sleep, start };
};
