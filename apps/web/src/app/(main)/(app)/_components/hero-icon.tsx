"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { BellIcon, MousePointer2Icon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "cn";

import { noop } from "#/lib/noop.ts";

const HOLD_MS = 2200;

interface Tile {
  className: string;
  glyph: ReactNode;
  name: string;
}

const tiles: Tile[] = [
  {
    className: "bg-emerald-500",
    glyph: (
      <span className="flex h-4 w-7 rounded-full bg-white/35 p-0.5">
        <span className="hero-toggle size-3 rounded-full bg-white" />
      </span>
    ),
    name: "toggle",
  },
  {
    className: "bg-violet-500",
    glyph: (
      <span className="hero-loader size-6 rounded-full border-3 border-white/35 border-t-white" />
    ),
    name: "loader",
  },
  {
    className: "bg-amber-400",
    glyph: (
      <span className="flex h-6 items-end gap-1">
        <span className="hero-bar h-3 w-1.5 rounded-full bg-white" />
        <span className="hero-bar h-6 w-1.5 rounded-full bg-white" />
        <span className="hero-bar h-4 w-1.5 rounded-full bg-white" />
      </span>
    ),
    name: "chart",
  },
  {
    className: "bg-rose-500",
    glyph: <BellIcon className="hero-bell size-6 fill-white text-white" />,
    name: "bell",
  },
  {
    className: "bg-sky-500",
    glyph: <MousePointer2Icon className="hero-press size-6 fill-white text-white" />,
    name: "pointer",
  },
];

/** The headline's icon: a tile holding a small component at work, swapped for the next while `playing`. */
export const HeroIcon = ({ playing }: { playing: boolean }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!playing) {
      return noop;
    }

    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % tiles.length);
    }, HOLD_MS);

    return () => {
      clearInterval(timer);
    };
  }, [playing]);

  return (
    <span aria-hidden="true" className="relative inline-block size-[1.05em] align-[-0.2em]">
      <AnimatePresence initial={false}>
        {tiles.map((tile, at) =>
          at === index ? (
            <motion.span
              key={tile.name}
              className={cn(
                "hero-tile absolute inset-0 grid place-items-center rounded-[0.28em]",
                tile.className,
              )}
              initial={{ opacity: 0, rotate: -40, scale: 0.4 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 40, scale: 0.4 }}
              transition={{ bounce: 0.35, duration: 0.5, type: "spring" }}
            >
              {tile.glyph}
            </motion.span>
          ) : null,
        )}
      </AnimatePresence>
    </span>
  );
};
