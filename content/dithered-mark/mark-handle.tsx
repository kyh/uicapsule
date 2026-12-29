"use client";

import { useState } from "react";
import type { ComponentProps, KeyboardEvent } from "react";
import { motion, useMotionValueEvent, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import type { Point } from "./curve";

const KEYS = new Map<string, Point>([
  ["ArrowDown", { x: 0, y: 1 }],
  ["ArrowLeft", { x: -1, y: 0 }],
  ["ArrowRight", { x: 1, y: 0 }],
  ["ArrowUp", { x: 0, y: -1 }],
]);

interface MarkHandleProps {
  describe: () => string;
  label: string;
  onNudge: (direction: Point) => void;
  onReset: () => void;
  /** Position in hundredths of the mark's width. */
  x: MotionValue<number>;
  y: MotionValue<number>;
}

/** A point on the mark that also moves with the arrow keys, through one hidden range input. */
export const MarkHandle = ({
  children,
  className,
  describe,
  label,
  onNudge,
  onReset,
  x,
  y,
  ...props
}: MarkHandleProps &
  Omit<ComponentProps<typeof motion.div>, keyof MarkHandleProps | "children"> & {
    children: React.ReactNode;
  }) => {
  const [spoken, setSpoken] = useState(describe);
  const translateX = useTransform(x, (value) => `${String(value)}cqw`);
  const translateY = useTransform(y, (value) => `${String(value)}cqw`);

  const speak = () => {
    if (document.activeElement instanceof HTMLInputElement) {
      setSpoken(describe());
    }
  };

  useMotionValueEvent(x, "change", speak);
  useMotionValueEvent(y, "change", speak);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const direction = KEYS.get(event.key);

    if (direction) {
      const reach = event.shiftKey ? 5 : 1;

      event.preventDefault();
      onNudge({ x: direction.x * reach, y: direction.y * reach });
    } else if (event.key === "Home" || event.key === "Escape") {
      event.preventDefault();
      onReset();
    }
  };

  return (
    <motion.div
      {...props}
      style={{ x: translateX, y: translateY }}
      className={cn("absolute top-0 left-0 size-0", className)}
    >
      <input
        type="range"
        min={-30}
        max={130}
        value={Math.round(x.get())}
        aria-label={label}
        aria-valuetext={spoken}
        readOnly
        onFocus={speak}
        onKeyDown={onKeyDown}
        className="peer sr-only"
      />
      {children}
    </motion.div>
  );
};
