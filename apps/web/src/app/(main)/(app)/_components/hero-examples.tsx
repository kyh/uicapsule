"use client";

import { AnimatePresence, motion } from "motion/react";

import { useRotation } from "./use-rotation.ts";

const HOLD_MS = 3600;

const lines = [
  "Describe what you’re looking for",
  "A gift card you scratch to reveal",
  "A slider that stretches when you pull it",
  "A chart made of melting blobs",
  "A paperback that opens in 3D",
  "A login page with some drama",
];

/**
 * The empty prompt box's placeholder: what to type, then asks the gallery answers with the right
 * component first, one at a time while `playing`.
 */
export const HeroExamples = ({ playing }: { playing: boolean }) => {
  const index = useRotation(lines.length, HOLD_MS, playing);

  return (
    <span
      aria-hidden="true"
      className="text-muted-foreground pointer-events-none absolute top-3 right-2 left-12 grid text-base leading-6"
    >
      <AnimatePresence initial={false}>
        {lines.map((line, at) =>
          at === index ? (
            <motion.span
              key={line}
              className="[grid-area:1/1]"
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
};
