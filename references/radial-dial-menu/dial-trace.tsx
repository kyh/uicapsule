"use client";

import { useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import type { DialLayout } from "./dial-layout";

import { polar, traceAcross, traceDown } from "./dial-geometry";
import { DISH_EM, PANEL_WIDTH, STACK_GUTTER } from "./dial-layout";

const GROOVE = 19.4;
const DRAW = { duration: 0.75, ease: [0.16, 1, 0.3, 1] } as const;

const STROKES = [
  { opacity: 0.12, width: 5 },
  { opacity: 0.6, width: 1.5 },
] as const;

interface DialTraceProps {
  color: string;
  from?: number;
  layout: DialLayout;
  row: number;
  still: boolean;
  x: MotionValue<number>;
  y: MotionValue<number>;
}

export const DialTrace = ({ color, from = 0, layout, row, still, x, y }: DialTraceProps) => {
  const { dial, dialTop, stacked, width } = layout;
  const target = useMotionValue(row);
  const sprung = useSpring(target, { damping: 26, stiffness: 320 });
  const rowY = still ? target : sprung;
  const radius = (GROOVE / DISH_EM) * dial;
  const start = polar(from, radius);

  useEffect(() => {
    target.set(row);
  }, [row, target]);

  const d = useTransform(() => {
    const center = { x: width / 2 + x.get(), y: dialTop + dial / 2 + y.get() };
    const end = { x: stacked ? STACK_GUTTER : width - PANEL_WIDTH, y: rowY.get() };
    const line = { center, end, from, radius };

    return stacked ? traceDown(line) : traceAcross(line);
  });

  const dotX = useTransform(() => width / 2 + x.get() + start.x);
  const dotY = useTransform(() => dialTop + dial / 2 + y.get() + start.y);

  return (
    <motion.g initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      {STROKES.map((stroke) => (
        <motion.path
          key={stroke.width}
          d={d}
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeOpacity={stroke.opacity}
          strokeWidth={stroke.width}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={DRAW}
        />
      ))}
      <motion.circle cx={dotX} cy={dotY} r={3} fill={color} />
    </motion.g>
  );
};
