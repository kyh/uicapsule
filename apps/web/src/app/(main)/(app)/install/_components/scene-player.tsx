"use client";

import { cn } from "cn";
import { Heart } from "lucide-react";
import { motion } from "motion/react";
import { arrowHead } from "@repo/inspector/annotations";
import { PlayIcon } from "@repo/ui/components/play-icon";

import type { CSSProperties } from "react";
import type { Transition } from "motion/react";

export interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** The demo page's player card, the thing that gets saved, and where the marks on it sit. */
export const CARD = { height: 150, width: 300, x: 372, y: 62 } satisfies Box;
export const ARROW_FROM = { x: 424, y: 258 };
export const ARROW_TO = { x: 486, y: 186 };
export const NOTE = { x: 262, y: 246 };
export const NOTE_TEXT = "Springs past the ends";
export const SHOT = { height: 252, width: 430, x: 252, y: 52 } satisfies Box;

export const placed = (box: Box) =>
  ({ height: box.height, left: box.x, top: box.y, width: box.width }) satisfies CSSProperties;

const Line = ({ width }: { width: number }) => (
  <span className="block h-2 rounded-full bg-zinc-200" style={{ width }} />
);

const SCRUB: Transition = {
  duration: 3.2,
  ease: "easeInOut",
  repeat: Infinity,
  times: [0, 0.4, 0.5, 0.62, 1],
};

const OVERSHOOT = 108;
const POSITIONS = [38, 100, OVERSHOOT, 100, 38];
const THUMB_KEYFRAMES = POSITIONS.map((position) => `${position}%`);
const FILL_KEYFRAMES = POSITIONS.map((position) => `${(position / OVERSHOOT) * 100 - 100}%`);

/**
 * A music player card with a scrubber. `live` sends the thumb past the end and springs it back,
 * the motion the reference was saved for.
 */
export const PlayerCard = ({ live = false, style }: { live?: boolean; style?: CSSProperties }) => (
  <div
    className="absolute flex flex-col rounded-2xl bg-white p-4 shadow-(--shadow-player-card)"
    data-target="card"
    style={style ?? placed(CARD)}
  >
    <div className="flex items-center gap-3">
      <span className="size-14 shrink-0 rounded-xl bg-linear-135/srgb from-sky-500 to-blue-900 to-70%" />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="text-(length:--text-lead) leading-5 font-semibold tracking-tight text-zinc-900">
          Night Drive
        </span>
        <Line width={84} />
      </span>
      <Heart className="size-4 text-zinc-400" strokeWidth={1.75} />
      <span className="grid size-9 place-items-center rounded-full bg-zinc-900 text-white">
        <PlayIcon className="size-4 fill-current" strokeWidth={0} />
      </span>
    </div>
    <div className="mt-auto flex flex-col gap-1.5">
      <span className="relative h-1 rounded-full bg-zinc-200">
        <span
          className="absolute inset-y-0 left-0 overflow-hidden rounded-full"
          style={{ width: `${OVERSHOOT}%` }}
        >
          <motion.span
            animate={{ x: live ? FILL_KEYFRAMES : FILL_KEYFRAMES[0] }}
            className="absolute inset-0 bg-zinc-900"
            initial={false}
            transition={live ? SCRUB : { duration: 0 }}
          />
        </span>
        <motion.span
          animate={{ x: live ? THUMB_KEYFRAMES : THUMB_KEYFRAMES[0] }}
          className="absolute inset-0"
          initial={false}
          transition={live ? SCRUB : { duration: 0 }}
        >
          <span className="absolute top-1/2 left-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-900 ring-2 ring-white" />
        </motion.span>
      </span>
      <span className="flex justify-between font-mono text-2xs text-zinc-500 tabular-nums">
        <span>1:24</span>
        <span>-2:28</span>
      </span>
    </div>
  </div>
);

const headPoints = arrowHead(ARROW_FROM, ARROW_TO, 14)
  .map((corner) => `${corner.x},${corner.y}`)
  .join(" ");

const StaticMarks = () => (
  <>
    <svg className="absolute inset-0 size-full overflow-visible">
      <line
        className="uic-stroke"
        x1={ARROW_FROM.x}
        x2={ARROW_TO.x}
        y1={ARROW_FROM.y}
        y2={ARROW_TO.y}
      />
      <polygon className="uic-head" points={headPoints} />
    </svg>
    <span className="uic-note" style={{ left: NOTE.x, top: NOTE.y }}>
      {NOTE_TEXT}
    </span>
  </>
);

/** The capture: the card and the marks on it, cropped to `SHOT` and drawn `scale` times its size. */
export const Shot = ({ className, scale }: { className?: string; scale: number }) => (
  <span
    className={cn("relative block overflow-hidden bg-white", className)}
    style={{ height: SHOT.height * scale, width: SHOT.width * scale }}
  >
    <span
      className="absolute top-0 left-0 block origin-top-left"
      style={{
        height: SHOT.y + SHOT.height,
        scale,
        translate: `${-SHOT.x * scale}px ${-SHOT.y * scale}px`,
        width: SHOT.x + SHOT.width,
      }}
    >
      <PlayerCard />
      <StaticMarks />
    </span>
  </span>
);
