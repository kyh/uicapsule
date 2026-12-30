"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { RiClaudeFill, RiCursorAiFill, RiOpenaiFill } from "@remixicon/react";
import { AnimatePresence, motion } from "motion/react";

import { noop } from "#/lib/noop.ts";

const HOLD_MS = 2400;

const spring = { bounce: 0.2, duration: 0.55, type: "spring" } as const;

interface Agent {
  logo?: ReactNode;
  name: string;
}

const agents: Agent[] = [
  { name: "your agent" },
  { logo: <RiClaudeFill className="hero-claude size-[0.85em]" />, name: "Claude" },
  { logo: <RiOpenaiFill className="size-[0.85em]" />, name: "Codex" },
  { logo: <RiCursorAiFill className="size-[0.85em]" />, name: "Cursor" },
];

/** The headline's first line, whose agent is swapped for the next one while `playing`. */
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
    <span className="relative flex justify-center gap-[0.22em]">
      <motion.span layout="position" transition={spring}>
        Give
      </motion.span>
      <AnimatePresence initial={false} mode="popLayout">
        {agents.map((agent, at) =>
          at === index ? (
            <motion.span
              key={agent.name}
              className="flex items-center gap-[0.14em] whitespace-nowrap"
              initial={{ filter: "blur(6px)", opacity: 0, y: "0.5em" }}
              animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
              exit={{ filter: "blur(6px)", opacity: 0, y: "-0.5em" }}
              transition={spring}
            >
              {agent.logo}
              {agent.name}
            </motion.span>
          ) : null,
        )}
      </AnimatePresence>
    </span>
  );
};
