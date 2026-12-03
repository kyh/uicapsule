"use client";

import { useEffect, useState } from "react";

/**
 * Text typed out over `duration` milliseconds once `on` turns true; empty before. `instant`
 * shows it whole, for a poster frame.
 */
export const Typed = ({
  duration,
  instant,
  on,
  text,
}: {
  duration: number;
  instant: boolean;
  on: boolean;
  text: string;
}) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!on || instant) {
      return () => {
        setCount(0);
      };
    }

    const step = duration / text.length;

    const timer = setInterval(() => {
      setCount((current) => Math.min(text.length, current + 1));
    }, step);

    return () => {
      clearInterval(timer);
      setCount(0);
    };
  }, [duration, instant, on, text]);

  if (!on) {
    return null;
  }

  return instant ? text : text.slice(0, count);
};
