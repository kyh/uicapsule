"use client";

import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "cn";

interface ReaderProps {
  hasAccess: boolean;
  label: string;
  grantedLabel: string;
}

const WAVES = [12, 20, 28];

/** The door's half of the pass. Pressing it brings the pass over for you. */
export const Reader = ({
  hasAccess,
  label,
  grantedLabel,
  className,
  ...props
}: ReaderProps & Omit<ComponentProps<typeof Button>, keyof ReaderProps>) => (
  <Button
    aria-label="Tap the pass on the reader"
    {...props}
    data-slot="echo-pass-reader"
    data-access={hasAccess ? "granted" : "idle"}
    className={cn(
      "@container absolute cursor-pointer rounded-[calc(100cqw*0.2)] outline-0 transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-97",
      className,
    )}
  >
    <span className="absolute inset-0 flex flex-col items-center justify-between rounded-[22cqw] border border-white/12 bg-[linear-gradient(170deg,#2b2b2b,#0c0c0c)] pt-[14cqw] pb-[13cqw] shadow-[0_20px_40px_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.12)]">
      <span className="relative grid size-[70cqw] place-items-center rounded-full bg-black/60 text-white shadow-[inset_0_2px_6px_rgb(0_0_0/0.9),0_1px_0_rgb(255_255_255/0.1)]">
        <motion.span
          className="absolute inset-0 rounded-full bg-(--echo-pass-accent)"
          initial={false}
          animate={{ opacity: hasAccess ? 1 : 0.9, scale: hasAccess ? 1 : 0.16 }}
          transition={{ bounce: 0.35, type: "spring", visualDuration: 0.35 }}
        />
        <svg
          aria-hidden
          viewBox="-40 -40 80 80"
          className="absolute inset-0 size-full"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.5"
        >
          {WAVES.map((radius, index) => (
            <motion.g
              key={radius}
              initial={false}
              animate={{ opacity: hasAccess ? [0.2, 1, 0.2] : 0.45 - index * 0.1 }}
              transition={
                hasAccess
                  ? { delay: index * 0.12, duration: 0.7, repeat: Infinity }
                  : { duration: 0.3 }
              }
            >
              <path
                d={`M${-radius * 0.7} ${-radius * 0.7}A${radius} ${radius} 0 0 0 ${-radius * 0.7} ${radius * 0.7}`}
              />
              <path
                d={`M${radius * 0.7} ${-radius * 0.7}A${radius} ${radius} 0 0 1 ${radius * 0.7} ${radius * 0.7}`}
              />
            </motion.g>
          ))}
        </svg>
      </span>
      <span className="relative h-[13cqw] w-full overflow-hidden [font-family:Helvetica,Arial,sans-serif] text-[11cqw] leading-[13cqw] tracking-[0.12em] text-white/80 uppercase">
        <AnimatePresence initial={false}>
          <motion.span
            key={hasAccess ? grantedLabel : label}
            className="absolute inset-0"
            initial={{ y: "100%" }}
            animate={{ y: "0%" }}
            exit={{ y: "-100%" }}
            transition={{ bounce: 0, type: "spring", visualDuration: 0.3 }}
          >
            {hasAccess ? grantedLabel : label}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  </Button>
);
