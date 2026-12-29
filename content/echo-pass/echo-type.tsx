"use client";

import type { ComponentProps, CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";

export type EchoTitle = readonly [string, string];

const LARGEST = 72;
const LINE = 370;
const LETTER = 1.2;

/** Size of the title in drawn units, small enough for the longer word to fit the pass. */
export const titleSize = (title: EchoTitle) =>
  Math.min(LARGEST, LINE / (Math.max(1, ...title.map((word) => word.length)) * LETTER));

export const TITLE_TYPE =
  "text-center [font-family:Syne,ui-sans-serif,sans-serif] leading-[0.8] font-extrabold tracking-[-0.042em] whitespace-nowrap uppercase";

export interface EchoSettings {
  /** How many outlines follow the title out. */
  echoes?: number;
  /** How much bigger each outline is than the one before it. */
  spread?: number;
  /** Seconds between one outline and the next. */
  delay?: number;
}

interface EchoTypeProps extends EchoSettings {
  title: EchoTitle;
  isSounding: boolean;
}

/** The title, repeated outward as outlines, one after another, for as long as it is sounding. */
export const EchoType = ({
  title,
  isSounding,
  echoes = 7,
  spread = 0.3,
  delay = 0.11,
  className,
  ...props
}: EchoTypeProps & Omit<ComponentProps<"div">, keyof EchoTypeProps>) => {
  const reduced = useReducedMotion() === true;
  const size = titleSize(title);
  const pause = Math.max(0.35, echoes * delay * 0.6);

  return (
    <div
      aria-hidden
      {...props}
      data-slot="echo-pass-echo"
      className={cn(
        "pointer-events-none absolute isolate top-[61.6%] left-[43.75%] size-0",
        className,
      )}
    >
      {Array.from({ length: echoes }, (_, index) => {
        const scale = 1 + spread * (index + 1);
        const presence = Math.round(100 - (index / echoes) * 62);

        const type: CSSProperties = {
          WebkitTextStroke: `2.6px color-mix(in oklab, var(--echo-line) ${presence}%, var(--echo-ground))`,
          color: "var(--echo-ground)",
          fontSize: `calc(${(size * scale) / 4.8} * 1cqw)`,
        };

        return (
          <div
            key={scale}
            className="absolute top-0 left-0 -translate-1/2 scale-y-90"
            style={{ zIndex: -index }}
          >
            <motion.div
              className={cn(TITLE_TYPE, "[paint-order:stroke_fill]")}
              style={type}
              initial={false}
              animate={
                isSounding && !reduced
                  ? { opacity: [0, 1, 1, 0], scale: [1 - (spread / scale) * 0.9, 1, 1.01, 1.03] }
                  : { opacity: isSounding ? 1 : 0, scale: 1 }
              }
              transition={
                isSounding && !reduced
                  ? {
                      delay: index * delay,
                      duration: 1.15,
                      ease: [0.16, 1, 0.3, 1],
                      repeat: Infinity,
                      repeatDelay: pause,
                      times: [0, 0.22, 0.62, 1],
                    }
                  : { duration: 0.3 }
              }
            >
              {title[0]}
              <br />
              {title[1]}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
};
