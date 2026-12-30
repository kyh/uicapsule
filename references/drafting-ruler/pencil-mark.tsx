import type { ComponentProps } from "react";
import { motion } from "motion/react";
import { cn } from "cn";

import type { RulerEdge, SheetPoint } from "./ruler-geometry";
import { lengthText } from "./ruler-geometry";

export interface PencilMark extends SheetPoint {
  angle: number;
  /** Drawn by the demo, so the demo may rub it out again. */
  demo: boolean;
  edge: RulerEdge;
  id: number;
  length: number;
}

const wobble = (step: number, seed: number) => Math.sin(step * 1.7 + seed) * Math.sin(step * 0.53);

/** A hand-drawn stroke along x: straight enough to trust, uneven enough to be graphite. */
export const strokePath = (width: number, seed: number) => {
  const steps = Math.max(1, Math.ceil(width / 9));

  return Array.from({ length: steps + 1 }, (_, step) => {
    const x = (width * step) / steps;

    return `${step === 0 ? "M" : "L"}${x.toFixed(1)} ${(wobble(step, seed) * 0.32).toFixed(2)}`;
  }).join(" ");
};

const SLASH = "M-5 6 L5 -6";

/** One finished dimension: the stroke, a slash at each end, and its length. */
export const MarkInk = ({
  mark,
  unit,
  weight,
  className,
  ...props
}: { mark: PencilMark; unit: number; weight: number } & Omit<
  ComponentProps<"svg">,
  "children"
>) => {
  const width = mark.length * unit;
  const outside = mark.edge === "cm" ? -1 : 1;

  return (
    <svg
      aria-hidden="true"
      {...props}
      className={cn("absolute top-0 left-0 size-px overflow-visible fill-none", className)}
    >
      <path
        d={strokePath(width, mark.id)}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={weight}
      />
      <path
        d={strokePath(width, mark.id + 3)}
        stroke="currentColor"
        strokeDasharray="31 7 53 4 17 9"
        strokeWidth={weight * 0.6}
        opacity={0.55}
        transform="translate(0 0.8)"
      />
      {[0, width].map((x, end) => (
        <motion.path
          key={x}
          d={SLASH}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: end * 0.12, duration: 0.14 }}
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth={weight * 1.1}
          style={{ x }}
        />
      ))}
      <motion.text
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.18, duration: 0.2 }}
        x={width / 2}
        y={outside * 16}
        dominantBaseline="central"
        textAnchor="middle"
        className="fill-current text-[15px] font-medium"
      >
        {lengthText(mark.length, mark.edge)}
      </motion.text>
    </svg>
  );
};
