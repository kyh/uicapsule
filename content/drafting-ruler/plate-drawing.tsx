import type { ComponentProps } from "react";
import { cn } from "cn";

import type { RulerGuide } from "./ruler-geometry";

/** The dimensions missing from {@link PlateDrawing}. */
export const PLATE_GUIDES: readonly RulerGuide[] = [
  { edge: "cm", from: { x: -4, y: 3 }, to: { x: 4, y: 3 } },
  { edge: "cm", from: { x: 0.6, y: -5.15 }, to: { x: 4.6, y: -2.15 } },
  { edge: "in", from: { x: -5, y: -4.35 }, to: { x: -5, y: 2 } },
];

const HOLES = [-2.54, 2.54] as const;

/** A part drawn at full size: a chamfered plate with a bore, two bolt holes, its side view, and no dimensions. */
export const PlateDrawing = ({ className, ...props }: ComponentProps<"svg">) => (
  <svg
    viewBox="-6 -5 17 10"
    aria-hidden="true"
    {...props}
    className={cn(
      "absolute top-[calc(var(--cm)*-6)] left-[calc(var(--cm)*-6)] h-[calc(var(--cm)*10)] w-[calc(var(--cm)*17)] fill-none stroke-slate-600 [&_*]:[vector-effect:non-scaling-stroke]",
      className,
    )}
  >
    <g strokeWidth="1" className="stroke-slate-400">
      <path d="M-4 3.15V4.2M4 3.15V4.2M0.09 -3.47L0.72 -4.31M4.09 -0.47L4.72 -1.31M-4.15 -3.35H-5.2M-4.15 3H-5.2" />
      <path
        d="M-3.3 1.6H-1.8M-2.54 0.85V2.35M1.8 1.6H3.3M2.54 0.85V2.35M7.5 -1H10M7.5 1.6H10M-3.1 -1H1.1M-1 -3.1V1.1"
        strokeDasharray="12 3 2 3"
      />
    </g>
    <path
      d="M-4 -3.35H0L4 -0.35V3H-4Z"
      strokeWidth="2"
      strokeLinejoin="round"
      className="fill-slate-500/6"
    />
    <path d="M8 -3.35H9.5V3H8Z" strokeWidth="2" className="fill-slate-500/6" />
    <path d="M8 -0.35H9.5" strokeWidth="1.5" />
    <path
      d="M8 -2.5H9.5M8 0.5H9.5M8 -2.1H8.6V0.1H8M8 1.15H9.5M8 2.05H9.5"
      strokeWidth="1"
      strokeDasharray="5 3"
      className="stroke-slate-500"
    />
    <g strokeWidth="1.5">
      <circle cx="-1" cy="-1" r="1.5" />
      <circle cx="-1" cy="-1" r="1.1" strokeWidth="1" />
      {HOLES.map((x) => (
        <circle key={x} cx={x} cy="1.6" r="0.45" />
      ))}
    </g>
  </svg>
);
