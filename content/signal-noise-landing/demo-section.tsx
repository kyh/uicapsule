"use client";

import { Fragment, useEffect, useReducer, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { HalftoneWave } from "./halftone-wave";
import type { WaveStyle } from "./halftone-wave";

type Phase = "acquiring" | "idle" | "locked";

const nextPhase = (phase: Phase, event: "lock" | "press") => {
  if (event === "lock") {
    return phase === "acquiring" ? "locked" : phase;
  }

  return phase === "idle" ? "acquiring" : "idle";
};

const SignalShare = ({ noise }: { noise: MotionValue<number> }) => {
  const [share, setShare] = useState(0);

  useMotionValueEvent(noise, "change", (value) => {
    setShare(Math.round((1 - value) * 100));
  });

  return <span className="tabular-nums">{String(share).padStart(2, "0")}%</span>;
};

export interface DemoSectionProps {
  /** Button lines before, while and after the signal comes in. */
  lines: { acquiring: string; idle: readonly string[]; locked: readonly string[] };
  /** Seconds the static takes to resolve. */
  seconds?: number;
  wave?: WaveStyle;
}

const Lines = ({ lines }: { lines: readonly string[] }) =>
  lines.map((line, index) => (
    <Fragment key={line}>
      {index > 0 && <br />}
      {line}
    </Fragment>
  ));

/** A dark field with one round button. Press it and static spreads out, then resolves into the wave. */
export const DemoSection = ({
  children,
  lines,
  seconds = 4.5,
  wave,
  className,
  ...props
}: DemoSectionProps & Omit<ComponentProps<"section">, keyof DemoSectionProps>) => {
  const ref = useRef<HTMLElement>(null);
  const calm = useReducedMotion() ?? false;
  const [phase, dispatch] = useReducer(nextPhase, "idle");
  const noise = useMotionValue(1);
  const reveal = useMotionValue(0);
  const open = phase !== "idle";

  useEffect(() => {
    const spread = animate(reveal, open ? 1 : 0, {
      duration: calm ? 0 : 0.9,
      ease: open ? [0.3, 0, 0.3, 1] : [0.4, 0, 1, 1],
    });

    return () => {
      spread.stop();
    };
  }, [calm, open, reveal]);

  useEffect(() => {
    if (phase !== "acquiring") {
      return () => null;
    }

    noise.set(1);

    const lock = animate(noise, 0, {
      delay: calm ? 0 : 0.7,
      duration: calm ? 0 : seconds,
      ease: [0.45, 0, 0.35, 1],
      onComplete: () => {
        dispatch("lock");
      },
    });

    return () => {
      lock.stop();
    };
  }, [calm, noise, phase, seconds]);

  const faces = {
    acquiring: (
      <>
        {lines.acquiring}
        <br />
        <SignalShare noise={noise} />
      </>
    ),
    idle: <Lines lines={lines.idle} />,
    locked: <Lines lines={lines.locked} />,
  } satisfies Record<Phase, ReactNode>;

  return (
    <section
      data-slot="demo-section"
      className={cn(
        "relative flex h-[80vh] min-h-105 items-center justify-center overflow-hidden border-y border-(--line) bg-black",
        className,
      )}
      {...props}
      ref={ref}
    >
      <HalftoneWave {...wave} noise={noise} reveal={reveal} surface={ref} />
      <Button
        aria-pressed={open}
        className="relative z-10 flex size-50 cursor-pointer items-center justify-center rounded-full border border-white/80 bg-black/55 text-center text-[0.8rem] leading-[1.4] text-white uppercase outline-0 outline-offset-6 outline-white transition-[scale,background-color] duration-300 backdrop-blur-xs hover:bg-[#2a2a2a]/60 focus-visible:outline-1 active:scale-97 motion-safe:hover:scale-110 motion-safe:active:scale-105"
        onClick={() => {
          dispatch("press");
        }}
      >
        <span data-quiet>{faces[phase]}</span>
      </Button>
      {children}
    </section>
  );
};
