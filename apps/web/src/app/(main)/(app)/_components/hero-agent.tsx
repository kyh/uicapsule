"use client";

import { useEffect, useState } from "react";
import { RiClaudeFill, RiGeminiFill, RiGrokAiFill, RiOpenaiFill } from "@remixicon/react";
import { AnimatePresence, motion } from "motion/react";

import { noop } from "#/lib/noop.ts";

const HOLD_MS = 2500;

const agents = [
  { Logo: RiClaudeFill, name: "claude", tilt: 8 },
  { Logo: RiOpenaiFill, name: "codex", tilt: -9 },
  { Logo: RiGrokAiFill, name: "grok", tilt: 6 },
  { Logo: RiGeminiFill, name: "gemini", tilt: -7 },
];

const pop = {
  opacity: { duration: 0.16, ease: "easeOut" },
  transform: { bounce: 0.5, type: "spring", visualDuration: 0.36 },
} as const;

const drop = { duration: 0.2, ease: "easeIn" } as const;

const pose = (scale: number, tilt: number) => `scale(${scale}) rotate(${tilt}deg)`;

/**
 * The headline's icon: an agent's logo on a tilted tile, popped out for the next agent's while
 * `playing`. Whole `transform` strings keep the swap on the compositor.
 */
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
    <span aria-hidden="true" className="relative inline-block size-[0.82em] align-[-0.05em]">
      <AnimatePresence initial={false}>
        {agents.map(({ Logo, name, tilt }, at) =>
          at === index ? (
            <motion.span
              key={name}
              data-agent={name}
              className="hero-agent absolute inset-0 grid place-items-center rounded-[0.2em]"
              initial={{ opacity: 0, transform: pose(0.4, tilt - 24) }}
              animate={{ opacity: 1, transform: pose(1, tilt) }}
              exit={{ opacity: 0, transform: pose(0.5, tilt + 12), transition: drop }}
              transition={pop}
            >
              <Logo className="size-[0.6em]" />
            </motion.span>
          ) : null,
        )}
      </AnimatePresence>
    </span>
  );
};
