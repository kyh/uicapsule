import { useEffect } from "react";
import { animate, useMotionValue, useReducedMotion, useTransform } from "motion/react";

import type { GlassGeometry } from "./glass-geometry";

const STILL = { duration: 0 } as const;

interface LiquidOptions {
  bounce: number;
  /** Seconds the pill takes to stretch, everything else keeps time with it. */
  duration: number;
  collapsedWidth: number;
  expanded: boolean;
  expandedWidth: number;
  gap: number;
  /** Space around the bodies, so an overshooting spring is never cut. */
  margin: number;
  open: boolean;
  panelHeight: number;
  pillHeight: number;
}

/** Springs that stretch the pill and let a drop fall out of it, spread and fill into the panel. */
export const useLiquid = ({
  bounce,
  collapsedWidth,
  duration,
  expanded,
  expandedWidth,
  gap,
  margin,
  open,
  panelHeight,
  pillHeight,
}: LiquidOptions) => {
  const reduced = useReducedMotion() ?? false;
  const targetWidth = expanded ? expandedWidth : collapsedWidth;
  const width = useMotionValue(targetWidth);
  const fall = useMotionValue(0);
  const spread = useMotionValue(0);
  const fill = useMotionValue(0);
  const glow = useMotionValue(0);

  useEffect(() => {
    const motion = animate(
      width,
      targetWidth,
      reduced ? STILL : { bounce, type: "spring", visualDuration: duration },
    );

    return () => {
      motion.stop();
    };
  }, [bounce, duration, reduced, targetWidth, width]);

  useEffect(() => {
    const motion = animate(glow, expanded ? 1 : 0, { duration: 0.3 });

    return () => {
      motion.stop();
    };
  }, [expanded, glow]);

  useEffect(() => {
    const spring = (delay: number, length: number, give: number) =>
      reduced
        ? STILL
        : ({
            bounce: give,
            delay: delay * duration,
            type: "spring",
            visualDuration: length * duration,
          } as const);

    const motions = open
      ? [
          animate(fall, 1, spring(0.3, 0.8, bounce * 0.8)),
          animate(spread, 1, spring(0.6, 0.95, bounce)),
        ]
      : [animate(spread, 0, spring(0, 0.6, 0)), animate(fall, 0, spring(0.35, 0.6, 0))];

    return () => {
      for (const motion of motions) {
        motion.stop();
      }
    };
  }, [bounce, duration, fall, open, reduced, spread]);

  useEffect(() => {
    const first = open && fill.get() < 1;

    const motion = animate(
      fill,
      open ? panelHeight : 0,
      reduced
        ? STILL
        : {
            bounce: open ? bounce * 0.8 : 0,
            delay: first ? duration * 0.7 : 0,
            type: "spring",
            visualDuration: duration * (open ? 0.9 : 0.6),
          },
    );

    return () => {
      motion.stop();
    };
  }, [bounce, duration, fill, open, panelHeight, reduced]);

  const geometry = useTransform(() => {
    const speed = reduced ? 0 : width.getVelocity();
    const rush = Math.min(Math.max(speed / 14_000, -0.12), 0.14);
    const height = pillHeight * (1 - rush);
    const top = margin + (pillHeight - height) / 2;
    const bottom = top + height;
    const bead = pillHeight * 0.56;
    const start = bottom - bead - 6;
    const rest = margin + pillHeight + gap;

    return {
      center: margin + expandedWidth / 2,
      dropHeight: Math.max(bead * Math.min(fall.get() * 1.4, 1), fill.get()),
      dropRadius: pillHeight / 2,
      dropTop: start + (rest - start) * fall.get(),
      dropWidth: Math.max(bead + (expandedWidth - bead) * spread.get(), 0),
      pillHeight: height,
      pillWidth: Math.max(width.get(), pillHeight),
      pinch: Math.max(gap * 0.9, 1),
      top,
    } satisfies GlassGeometry;
  });

  return { geometry, glow, reduced };
};
