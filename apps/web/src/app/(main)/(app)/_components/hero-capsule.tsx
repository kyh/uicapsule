import type { ReactNode } from "react";
import { AudioLinesIcon, BellIcon, HeartIcon, MousePointer2Icon } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "cn";

interface Tile {
  className: string;
  glyph: ReactNode;
  name: string;
}

const toggle: Tile = {
  className: "bg-emerald-500",
  glyph: (
    <span className="flex h-4 w-7 rounded-full bg-white/35 p-0.5">
      <span className="hero-toggle size-3 rounded-full bg-white" />
    </span>
  ),
  name: "toggle",
};

const loader: Tile = {
  className: "bg-violet-500",
  glyph: (
    <span className="hero-loader size-6 rounded-full border-3 border-white/35 border-t-white" />
  ),
  name: "loader",
};

const chart: Tile = {
  className: "bg-amber-400",
  glyph: (
    <span className="flex h-6 items-end gap-1">
      <span className="hero-bar h-3 w-1.5 rounded-full bg-white" />
      <span className="hero-bar h-6 w-1.5 rounded-full bg-white" />
      <span className="hero-bar h-4 w-1.5 rounded-full bg-white" />
    </span>
  ),
  name: "chart",
};

const bell: Tile = {
  className: "bg-rose-500",
  glyph: <BellIcon className="hero-bell size-6 fill-white text-white" />,
  name: "bell",
};

const island: Tile = {
  className: "bg-white",
  glyph: <span className="hero-island h-3.5 w-7 rounded-full bg-neutral-900" />,
  name: "island",
};

const pointer: Tile = {
  className: "bg-sky-500",
  glyph: <MousePointer2Icon className="hero-press size-6 fill-white text-white" />,
  name: "pointer",
};

const slider: Tile = {
  className: "bg-neutral-900",
  glyph: (
    <span className="flex h-1 w-7 items-center rounded-full bg-white/35">
      <span className="hero-slider size-3 rounded-full bg-white" />
    </span>
  ),
  name: "slider",
};

const heart: Tile = {
  className: "bg-pink-500",
  glyph: <HeartIcon className="hero-press size-6 fill-white text-white" />,
  name: "heart",
};

const audio: Tile = {
  className: "bg-indigo-500",
  glyph: <AudioLinesIcon className="hero-press size-6 text-white" strokeWidth={2.5} />,
  name: "audio",
};

const sets = [
  [toggle, loader, chart],
  [bell, island, pointer],
  [heart, slider, audio],
];

const places = [
  { rotate: -14, x: -40, y: -18 },
  { rotate: 0, x: 0, y: -28 },
  { rotate: 14, x: 40, y: -18 },
];

const packed = { rotate: 0, scale: 0.4, x: 0, y: 20 };

/** The capsule above the headline. It opens, and three small working components spring out of it. */
export const HeroCapsule = ({ open, round }: { open: boolean; round: number }) => (
  <div aria-hidden="true" className="relative flex h-24 w-40 items-end justify-center">
    <motion.span
      className="hero-capsule-lid"
      initial={false}
      animate={open ? { rotate: 112 } : { rotate: 0 }}
      transition={{ bounce: open ? 0.35 : 0.15, duration: open ? 0.6 : 0.4, type: "spring" }}
    />
    {(sets[round % sets.length] ?? []).map((tile, index) => (
      <motion.span
        key={index}
        className="absolute bottom-3"
        initial={false}
        animate={open ? { ...places[index], scale: 1 } : packed}
        transition={{
          bounce: open ? 0.35 : 0,
          delay: open ? 0.06 + index * 0.05 : 0,
          duration: open ? 0.6 : 0.3,
          type: "spring",
        }}
      >
        <span
          key={tile.name}
          className={cn("hero-tile grid size-12 place-items-center rounded-xl", tile.className)}
        >
          {tile.glyph}
        </span>
      </motion.span>
    ))}
    <span className="hero-capsule-cup" />
  </div>
);
