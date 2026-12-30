import { cn } from "cn";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef } from "react";
import type { ComponentProps } from "react";

import type { LandingSite } from "./sites";

type Ridge = LandingSite["ridge"];

const FOOT = " 100,100 0,100";

const write = (ridge: Ridge) => ridge.map(([x, y]) => `${x},${y}`).join(" ") + FOOT;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const ease = (value: number) => 1 - (1 - value) ** 3;

const blend = (from: Ridge, to: Ridge, progress: number) =>
  to.map(([x, y], index) => {
    const [startX, startY] = from[index] ?? [x, y];
    const local = ease(clamp(progress * 1.6 - (index / to.length) * 0.6));

    return [startX + (x - startX) * local, startY + (y - startY) * local] as const;
  });

interface GroundProps {
  ridge: Ridge;
}

export const Ground = ({
  ridge,
  className,
  children,
  ...props
}: GroundProps & Omit<ComponentProps<"footer">, keyof GroundProps>) => {
  const reduced = useReducedMotion() ?? false;
  const grain = useId();
  const shown = useRef(ridge);
  const points = useMotionValue(write(ridge));

  useEffect(() => {
    const from = shown.current;

    if (from === ridge) {
      return () => null;
    }

    const roll = animate(0, 1, {
      duration: reduced ? 0 : 1.5,
      ease: "linear",
      onUpdate: (progress) => {
        shown.current = blend(from, ridge, progress);
        points.set(write(shown.current));
      },
    });

    return () => {
      roll.stop();
    };
  }, [points, reduced, ridge]);

  return (
    <footer
      {...props}
      data-slot="mars-ground"
      className={cn(
        "relative overflow-hidden border-t-[1.5px] border-(--ink) bg-(--rust) text-(--paper)",
        className,
      )}
    >
      <svg
        aria-hidden
        className="absolute inset-0 size-full"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        <motion.polygon className="fill-(--forest)" opacity="0.9" points={points} />
      </svg>
      <svg aria-hidden className="absolute inset-0 size-full opacity-10 mix-blend-overlay">
        <filter id={grain}>
          <feTurbulence
            baseFrequency="0.8"
            numOctaves="3"
            stitchTiles="stitch"
            type="fractalNoise"
          />
        </filter>
        <rect filter={`url(#${grain})`} height="100%" width="100%" />
      </svg>
      {children}
    </footer>
  );
};
