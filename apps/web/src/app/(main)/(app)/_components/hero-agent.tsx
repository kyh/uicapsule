"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { noop } from "#/lib/noop.ts";
import { ClaudeSticker, CodexSticker, GeminiSticker, GrokSticker } from "./hero-stickers.tsx";

const HOLD_MS = 2500;

const agents = [
  { Sticker: ClaudeSticker, name: "claude", tilt: 10 },
  { Sticker: CodexSticker, name: "codex", tilt: -10 },
  { Sticker: GrokSticker, name: "grok", tilt: 8 },
  { Sticker: GeminiSticker, name: "gemini", tilt: -12 },
];

const pop = {
  opacity: { duration: 0.16, ease: "easeOut" },
  transform: { bounce: 0.5, type: "spring", visualDuration: 0.36 },
} as const;

const drop = { duration: 0.2, ease: "easeIn" } as const;

const pose = (scale: number, tilt: number) => `scale(${scale}) rotate(${tilt}deg)`;

/**
 * The headline's icon: an agent's logo as a tilted sticker, popped out for the next agent's while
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
    <span aria-hidden="true" className="relative inline-block size-[0.96em] align-[-0.12em]">
      <AnimatePresence initial={false}>
        {agents.map(({ Sticker, name, tilt }, at) =>
          at === index ? (
            <motion.span
              key={name}
              className="hero-agent absolute inset-0"
              initial={{ opacity: 0, transform: pose(0.4, tilt - 24) }}
              animate={{ opacity: 1, transform: pose(1, tilt) }}
              exit={{ opacity: 0, transform: pose(0.5, tilt + 12), transition: drop }}
              transition={pop}
            >
              <Sticker />
            </motion.span>
          ) : null,
        )}
      </AnimatePresence>
    </span>
  );
};
