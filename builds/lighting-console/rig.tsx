"use client";

import { useEffect, useId, useRef } from "react";
import type { ComponentProps, CSSProperties, RefObject } from "react";
import { cn } from "cn";
import { useReducedMotion } from "motion/react";
import type { DeskOutput } from "./desk-output";
import { HEADS } from "./look";
import { createRigRenderer } from "./rig-renderer";
import type { HeadState } from "./rig-renderer";

const noop = () => null;

const SWING_SPEED = 4.2;

const pitch: CSSProperties & Record<`--${string}`, string> = {
  "--dim": "calc(0.4 + 0.6 * var(--house, 1))",
  "--pitch": "min(11.2cqw, 140px)",
};

const washOf = (states: readonly HeadState[]) => {
  const total = states.reduce((sum, { level }) => sum + level, 0);

  const channels = [0, 1, 2].map((channel) => {
    const lit = states.reduce((sum, { gel, level }) => sum + (gel[channel] ?? 0) * level, 0);
    const mean = total > 0 ? lit / total : 0;

    return Math.round(255 * (0.42 + 0.58 * (mean * Math.min(total / 3, 1))));
  });

  return `rgb(${channels.join(" ")})`;
};

const Truss = () => {
  const id = useId();

  return (
    <svg className="absolute top-3 left-1/2 h-[18px] w-[calc(var(--pitch)*8)] -translate-x-1/2 overflow-visible text-[color-mix(in_oklab,#9c9da1,#202126_calc((1-var(--house))*100%))] md:top-6">
      <defs>
        <pattern height="18" id={id} patternUnits="userSpaceOnUse" width="26">
          <path d="M0 16 L13 2 L26 16" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect fill={`url(#${id})`} height="18" width="100%" />
      <rect fill="currentColor" height="2.5" rx="1" width="100%" />
      <rect fill="currentColor" height="2.5" rx="1" width="100%" y="15.5" />
    </svg>
  );
};

const Head = ({ index, ref }: { index: number; ref: (node: HTMLElement | null) => void }) => (
  <span
    className="absolute top-[30px] left-1/2 h-14 w-9 origin-top -translate-x-1/2 scale-65 md:top-[42px] md:scale-100"
    style={{ marginLeft: `calc((${index} - ${(HEADS - 1) / 2}) * var(--pitch))` }}
  >
    <span className="absolute top-0 left-1/2 h-2 w-3.5 brightness-(--dim) -translate-x-1/2 rounded-b-[3px] bg-[#8e8f94]" />
    <span className="absolute inset-x-0.5 top-1.5 h-8 brightness-(--dim) rounded-t-[10px] border-[3px] border-b-0 border-[#c9cace]" />
    <span className="absolute inset-x-[7px] top-4 h-9 origin-[50%_16px]" ref={ref}>
      <span className="absolute inset-0 rounded-[7px] bg-linear-to-r from-[#fbfbfc] to-[#d9dadd] shadow-[0_2px_4px_rgb(0_0_0/0.25),inset_0_-2px_0_rgb(0_0_0/0.06)] brightness-(--dim)">
        <span className="absolute inset-x-1.5 top-2 h-px bg-black/12 shadow-[0_3px_0_rgb(0_0_0/0.12),0_6px_0_rgb(0_0_0/0.12)]" />
        <span className="absolute inset-x-[3px] -bottom-0.5 h-[7px] rounded-full bg-[#1c1d20]" />
      </span>
      <span className="absolute inset-x-1 -bottom-px h-[5px] rounded-full bg-[color-mix(in_srgb,var(--gel),white_35%)] opacity-(--level) shadow-[0_0_10px_3px_var(--gel)]" />
    </span>
  </span>
);

interface RigProps {
  /** Smoke in the air, which is what makes a beam visible. */
  haze?: number;
  /** Highest device pixel ratio the wall is drawn at. Light is soft, so 1 is plenty. */
  maxPixelRatio?: number;
  /** Receives the average colour of the light every frame, to spill on whatever stands in it. */
  onWash?: (color: string) => void;
  output: DeskOutput;
  /** The part of the wall the beams play on. Defaults to the whole rig. */
  stageRef?: RefObject<HTMLElement | null>;
}

/** Eight moving heads on a truss, throwing whatever the desk outputs onto the wall behind the page. */
export const Rig = ({
  className,
  haze = 0.6,
  maxPixelRatio = 1,
  onWash,
  output,
  stageRef,
  style,
  ...props
}: RigProps & Omit<ComponentProps<"div">, keyof RigProps>) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headRefs = useRef(new Map<number, HTMLElement>());
  const hazeRef = useRef(haze);
  const washRef = useRef(onWash);
  const still = useReducedMotion() ?? false;

  useEffect(() => {
    hazeRef.current = haze;
    washRef.current = onWash;
  }, [haze, onWash]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;

    if (!root || !canvas) {
      return noop;
    }

    const heads = headRefs.current;
    const renderer = createRigRenderer(canvas, maxPixelRatio);
    let frame = 0;
    let previous = 0;
    let onscreen = true;
    let stale = true;
    let stage = 1;
    let swing = 0;
    let time = 0;

    const tick = (now: number) => {
      const seconds = previous ? Math.min((now - previous) / 1000, 0.1) : 0;
      previous = now;
      stale ||= renderer.pace(seconds);

      if (stale) {
        stale = false;
        renderer.measure();
        stage = (stageRef?.current ?? root).clientHeight;
      }

      if (!still) {
        time += seconds;
        swing += seconds * output.rate.get() * SWING_SPEED;
      }

      const states = renderer.draw(output, { haze: hazeRef.current, stage, swing, time });

      washRef.current?.(washOf(states));

      for (const [index, state] of states.entries()) {
        const head = heads.get(index);

        if (head) {
          head.style.transform = `rotate(${state.tilt.toFixed(4)}rad)`;
          head.style.setProperty("--gel", state.color);
          head.style.setProperty("--level", state.level.toFixed(3));
        }
      }

      frame = requestAnimationFrame(tick);
    };

    const refresh = () => {
      cancelAnimationFrame(frame);
      previous = 0;

      if (onscreen && document.visibilityState === "visible") {
        frame = requestAnimationFrame(tick);
      }
    };

    const sizes = new ResizeObserver(() => {
      stale = true;
    });

    const sight = new IntersectionObserver(([entry]) => {
      onscreen = entry?.isIntersecting ?? true;
      refresh();
    });

    sizes.observe(canvas);

    if (stageRef?.current) {
      sizes.observe(stageRef.current);
    }

    sight.observe(root);
    document.addEventListener("visibilitychange", refresh);
    refresh();

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      renderer.destroy();
    };
  }, [maxPixelRatio, output, stageRef, still]);

  return (
    <div
      aria-hidden="true"
      data-slot="rig"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden @container", className)}
      {...props}
      ref={rootRef}
      style={{ ...pitch, ...style }}
    >
      <canvas className="absolute inset-0 size-full" ref={canvasRef} />
      <Truss />
      {Array.from({ length: HEADS }, (_, index) => (
        <Head
          key={index}
          index={index}
          ref={(node) => {
            if (node) {
              headRefs.current.set(index, node);
            } else {
              headRefs.current.delete(index);
            }
          }}
        />
      ))}
    </div>
  );
};
