import { useEffect, useState } from "react";

import { noop } from "#/lib/noop.ts";

/** An index that steps through `count` items, one every `holdMs`, while `playing`. */
export const useRotation = (count: number, holdMs: number, playing: boolean) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!playing) {
      return noop;
    }

    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, holdMs);

    return () => {
      clearInterval(timer);
    };
  }, [count, holdMs, playing]);

  return index;
};
