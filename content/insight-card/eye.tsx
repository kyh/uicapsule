import { useId } from "react";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

const LASHES = [
  { d: "M5.2 15.4 3.4 17.6", id: "outer" },
  { d: "M9.4 17.6 8.6 20.2", id: "inner" },
  { d: "M14.6 17.6 15.4 20.2", id: "inner-end" },
  { d: "M18.8 15.4 20.6 17.6", id: "outer-end" },
];

interface EyeProps {
  /** 0 shut, 1 open. */
  open: MotionValue<number>;
  lookX: MotionValue<number>;
  lookY: MotionValue<number>;
  /** Iris size, 1 at rest. */
  focus: MotionValue<number>;
}

const shut = (open: number) => 1 - Math.min(1, Math.max(0, open));

export const Eye = ({ open, lookX, lookY, focus }: EyeProps) => {
  const clipId = useId();

  const outline = useTransform(open, (value) => {
    const top = 5 + shut(value) * 11.6;
    const bottom = 19 - shut(value) * 2.4;

    return `M2 12C2 12 5 ${top} 12 ${top}C19 ${top} 22 12 22 12C22 12 19 ${bottom} 12 ${bottom}C5 ${bottom} 2 12 2 12Z`;
  });

  const lashes = useTransform(open, [0, 0.25], [1, 0]);

  return (
    <svg
      aria-hidden
      className="size-full overflow-visible"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      <clipPath id={clipId}>
        <motion.path d={outline} />
      </clipPath>
      <g clipPath={`url(#${clipId})`} stroke="none">
        <motion.g style={{ scale: focus, x: lookX, y: lookY }}>
          <circle cx="12" cy="12" fill="none" r="3.1" stroke="currentColor" strokeWidth="1.9" />
        </motion.g>
      </g>
      <motion.path d={outline} />
      <motion.g style={{ opacity: lashes }}>
        {LASHES.map(({ d, id }) => (
          <path key={id} d={d} />
        ))}
      </motion.g>
    </svg>
  );
};
