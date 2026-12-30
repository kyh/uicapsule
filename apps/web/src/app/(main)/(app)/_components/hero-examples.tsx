"use client";

import { AnimatePresence, motion } from "motion/react";

import { useRotation } from "./use-rotation.ts";

const HOLD_MS = 3600;

const asks = [
  "A gift card you scratch",
  "A slider that stretches",
  "A chart made of blobs",
  "A book that opens in 3D",
  "A dramatic login page",
];

const lines = ["Describe a component", ...asks];

/** The empty prompt box's line on show: what to type, then asks the gallery answers with the right component first, one at a time while `playing`. `example` is the ask, empty on the first line. */
export const useExamples = (playing: boolean) => {
  const index = useRotation(lines.length, HOLD_MS, playing);

  return { example: asks[index - 1] ?? "", index };
};

/** The empty prompt box's placeholder: the line `useExamples` has on show. */
export const HeroExamples = ({ index }: { index: number }) => (
  <span
    aria-hidden="true"
    className="text-muted-foreground pointer-events-none absolute top-3 right-2 left-12 grid grid-cols-[minmax(0,1fr)] text-base leading-6"
  >
    <AnimatePresence initial={false}>
      {lines.map((line, at) =>
        at === index ? (
          <motion.span
            key={line}
            className="truncate [grid-area:1/1]"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ bounce: 0, type: "spring", visualDuration: 0.35 }}
          >
            {line}
          </motion.span>
        ) : null,
      )}
    </AnimatePresence>
  </span>
);
