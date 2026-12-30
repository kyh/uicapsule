"use client";

import { useEffect, useState } from "react";
import {
  RiClaudeFill,
  RiCopilotFill,
  RiCursorAiFill,
  RiGeminiFill,
  RiOpenaiFill,
} from "@remixicon/react";
import { AnimatePresence, motion } from "motion/react";

import { noop } from "#/lib/noop.ts";

const HOLD_MS = 2500;

const agents = [
  { Logo: RiClaudeFill, name: "claude" },
  { Logo: RiOpenaiFill, name: "codex" },
  { Logo: RiCursorAiFill, name: "cursor" },
  { Logo: RiGeminiFill, name: "gemini" },
  { Logo: RiCopilotFill, name: "copilot" },
];

/** The headline's icon: an agent's logo on a tile, swapped for the next agent's while `playing`. */
export const HeroAgent = ({ playing }: { playing: boolean }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!playing) {
      return noop;
    }

    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % agents.length);
    }, HOLD_MS);

    return () => {
      clearInterval(timer);
    };
  }, [playing]);

  return (
    <span aria-hidden="true" className="relative inline-block size-[1.05em] align-[-0.2em]">
      <AnimatePresence initial={false}>
        {agents.map(({ Logo, name }, at) =>
          at === index ? (
            <motion.span
              key={name}
              data-agent={name}
              className="hero-agent absolute inset-0 grid place-items-center rounded-[0.26em]"
              initial={{ filter: "blur(6px)", opacity: 0, rotate: -14, scale: 0.5 }}
              animate={{ filter: "blur(0px)", opacity: 1, rotate: 0, scale: 1 }}
              exit={{ filter: "blur(6px)", opacity: 0, rotate: 14, scale: 0.5 }}
              transition={{ bounce: 0.25, duration: 0.45, type: "spring" }}
            >
              <Logo className="size-[0.76em]" />
            </motion.span>
          ) : null,
        )}
      </AnimatePresence>
    </span>
  );
};
