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

/**
 * `Typed` in the room its whole text will take, held from the first letter, so a line that wraps
 * while it is typed doesn't push what follows.
 */
export const TypedBlock = (props: {
  duration: number;
  instant: boolean;
  on: boolean;
  text: string;
}) => (
  <span className="relative block">
    <span className="invisible">{props.text}</span>
    <span className="absolute inset-0">
      <Typed {...props} />
    </span>
  </span>
);
