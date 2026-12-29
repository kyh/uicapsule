"use client";

import type { ComponentProps, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

export interface Channel {
  color: string;
  mark: ReactNode;
  name: string;
}

const line = {
  fill: "none",
  stroke: "white",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 2.6,
} as const;

/** Invented networks: swap in your own names, colors and 24-unit marks. */
export const CHANNELS: readonly Channel[] = [
  {
    color: "#000000",
    mark: <path d="M6 15V9m4 10V5m4 11V8m4 5v-2" {...line} />,
    name: "Hummly",
  },
  {
    color: "#ff3b30",
    mark: (
      <g {...line}>
        <rect height="9" rx="2.5" width="14" x="5" y="10" />
        <path d="M7.5 5.8h9" />
      </g>
    ),
    name: "Stackd",
  },
  {
    color: "#2f6bff",
    mark: <path d="M8.5 8.5a5 5 0 1 0 7 7c-3 0-4.5-2-4.5-4.5S13 6 17.5 6" {...line} />,
    name: "Curlo",
  },
  {
    color: "#ff9f0a",
    mark: (
      <g {...line}>
        <circle cx="9" cy="12" r="4" />
        <path d="M15.5 7.5a6.5 6.5 0 0 1 0 9" />
      </g>
    ),
    name: "Pingo",
  },
];

export interface ChannelMarksProps {
  channels?: readonly Channel[];
  /** Each new number makes the marks hop once. */
  hop?: number;
}

export const ChannelMarks = ({
  channels = CHANNELS,
  hop = 0,
  className,
  ...props
}: ChannelMarksProps & Omit<ComponentProps<"ul">, "children" | keyof ChannelMarksProps>) => {
  const calm = useReducedMotion() ?? false;

  return (
    <ul
      data-slot="channel-marks"
      className={cn("mt-3 flex gap-2 max-md:gap-1.5", className)}
      {...props}
    >
      {channels.map(({ color, mark, name }, index) => (
        <motion.li
          key={`${name}-${String(hop)}`}
          animate={{ y: 0 }}
          className="grid size-8 shrink-0 place-items-center rounded-full max-md:size-7.5"
          initial={hop > 0 && !calm ? { y: -7 } : false}
          style={{ backgroundColor: color }}
          transition={{ bounce: 0.65, delay: index * 0.05, type: "spring", visualDuration: 0.28 }}
        >
          <svg aria-label={name} className="size-4.5" role="img" viewBox="0 0 24 24">
            {mark}
          </svg>
        </motion.li>
      ))}
    </ul>
  );
};
