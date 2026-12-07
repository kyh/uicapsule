"use client";

import { createContext, use, useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@repo/ui/lib/utils";

import type { ReactNode } from "react";

interface StageFrame {
  root: HTMLDivElement | null;
  scale: number;
}

const StageContext = createContext<StageFrame>({ root: null, scale: 1 });

/**
 * Whether a demo should play: on screen, and the viewer hasn't asked for reduced motion.
 * Off screen or reduced, it holds its poster frame.
 */
export const useStagePlayback = () => {
  const [outer, setOuter] = useState<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const reduced = useReducedMotion() === true;

  useEffect(() => {
    if (outer === null) {
      return () => {
        setInView(false);
      };
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry?.isIntersecting === true);
      },
      { threshold: 0.4 },
    );

    observer.observe(outer);

    return () => {
      observer.disconnect();
    };
  }, [outer]);

  return { outerRef: setOuter, playing: inView && !reduced };
};

/**
 * A fixed-size illustration scaled to fit its column. It is decoration beside the steps, so it is
 * hidden from assistive tech and ignores the pointer; `label` describes it once.
 */
export const DemoStage = ({
  children,
  className,
  height,
  label,
  outerRef,
  width,
}: {
  children: ReactNode;
  className?: string;
  height: number;
  label: string;
  outerRef?: (element: HTMLDivElement | null) => void;
  width: number;
}) => {
  const [outer, setOuter] = useState<HTMLDivElement | null>(null);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number | null>(null);
  const frame = useMemo(() => ({ root, scale: scale ?? 1 }), [root, scale]);

  useEffect(() => {
    if (outer === null) {
      return () => {
        setScale(null);
      };
    }

    const observer = new ResizeObserver(([entry]) => {
      setScale((entry?.contentRect.width ?? width) / width);
    });

    observer.observe(outer);

    return () => {
      observer.disconnect();
    };
  }, [outer, width]);

  return (
    <figure className={cn("m-0", className)}>
      <div
        ref={(element) => {
          setOuter(element);
          outerRef?.(element);
        }}
        className="relative w-full overflow-clip"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <div
          ref={setRoot}
          aria-hidden
          inert
          className="absolute top-0 left-0 origin-top-left select-none"
          style={{
            height,
            scale: scale ?? 1,
            visibility: scale === null ? "hidden" : "visible",
            width,
          }}
        >
          <StageContext value={frame}>{children}</StageContext>
        </div>
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
};

interface CursorPoint {
  x: number;
  y: number;
}

const centerOf = (frame: StageFrame, target: string) => {
  const element = frame.root?.querySelector(target);

  if (frame.root === null || element === undefined || element === null) {
    return null;
  }

  const stage = frame.root.getBoundingClientRect();
  const box = element.getBoundingClientRect();

  return {
    x: (box.left + box.width / 2 - stage.left) / frame.scale,
    y: (box.top + box.height / 2 - stage.top) / frame.scale,
  } satisfies CursorPoint;
};

/**
 * The pointer. It glides to the centre of the element `target` (a selector) picks, over
 * `duration` milliseconds, and dips while `pressed`.
 */
export const DemoCursor = ({
  duration,
  pressed,
  target,
}: {
  duration: number;
  pressed: boolean;
  target: string;
}) => {
  const frame = use(StageContext);
  const [point, setPoint] = useState<CursorPoint | null>(null);

  useEffect(() => {
    const request = requestAnimationFrame(() => {
      setPoint(centerOf(frame, target));
    });

    return () => {
      cancelAnimationFrame(request);
    };
  }, [frame, target]);

  return point === null ? null : (
    <motion.div
      className="pointer-events-none absolute top-0 left-0 z-50"
      initial={false}
      animate={{ x: point.x, y: point.y }}
      transition={{ duration: duration / 1000, ease: [0.45, 0, 0.2, 1] }}
    >
      <motion.svg
        animate={{ scale: pressed ? 0.86 : 1 }}
        className="-mt-px -ml-px block origin-top-left drop-shadow-[0_1px_2px_rgb(0_0_0/0.25)]"
        fill="none"
        height="22"
        transition={{ duration: 0.12 }}
        viewBox="0 0 18 22"
        width="18"
      >
        <path
          d="M1.5 1.5v16.6l4.3-4.1 2.8 6.4 2.9-1.3-2.8-6.3h6z"
          fill="#111"
          stroke="#fff"
          strokeLinejoin="round"
          strokeWidth="1.4"
        />
      </motion.svg>
    </motion.div>
  );
};
