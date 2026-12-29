"use client";

import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import type { CanvasPattern } from "./viewer-context";

const DRAWINGS: Record<Exclude<CanvasPattern, "none">, string> = {
  dots: "radial-gradient(currentColor 1px, transparent 1.4px)",
  grid: "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
};

interface CanvasBackdropProps {
  color: string;
  gap: number;
  height: number;
  log: MotionValue<number>;
  pattern: Exclude<CanvasPattern, "none">;
  width: number;
  x: MotionValue<number>;
  y: MotionValue<number>;
}

/** An endless pattern that pans and zooms with the image, fading in finer marks as it opens up. */
export const CanvasBackdrop = ({
  color,
  gap,
  height,
  log,
  pattern,
  width,
  x,
  y,
}: CanvasBackdropProps) => {
  const octave = useTransform(log, (value) => {
    const octaves = value / Math.LN2 + 0.001;

    return octaves - Math.floor(octaves);
  });

  const coarse = useTransform(octave, (value) => gap * 2 ** value);
  const fine = useTransform(coarse, (value) => value / 2);
  const fineOpacity = useTransform(octave, [0.35, 1], [0, 1]);
  const shift = pattern === "dots" ? 0.5 : 0;
  const coarseX = useTransform(() => width / 2 + x.get() - coarse.get() * shift);
  const coarseY = useTransform(() => height / 2 + y.get() - coarse.get() * shift);
  const fineX = useTransform(() => width / 2 + x.get() - fine.get() * shift);
  const fineY = useTransform(() => height / 2 + y.get() - fine.get() * shift);
  const coarseSize = useTransform(() => `${String(coarse.get())}px ${String(coarse.get())}px`);

  const coarsePosition = useTransform(
    () => `${String(coarseX.get())}px ${String(coarseY.get())}px`,
  );

  const fineSize = useTransform(() => `${String(fine.get())}px ${String(fine.get())}px`);
  const finePosition = useTransform(() => `${String(fineX.get())}px ${String(fineY.get())}px`);
  const backgroundImage = DRAWINGS[pattern];

  return (
    <div
      aria-hidden
      data-slot="image-canvas-backdrop"
      className="absolute inset-0"
      style={{ color }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ backgroundImage, backgroundPosition: coarsePosition, backgroundSize: coarseSize }}
      />
      <motion.div
        className="absolute inset-0"
        style={{
          backgroundImage,
          backgroundPosition: finePosition,
          backgroundSize: fineSize,
          opacity: fineOpacity,
        }}
      />
    </div>
  );
};
