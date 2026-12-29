"use client";

import type { Ref } from "react";
import { Button } from "@base-ui/react/button";
import { AnimatePresence, motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import type { DialIcon } from "./dial-sections";
import type { useDial } from "./use-dial";

interface DialKnobProps {
  accessibleLabel: string;
  color: string;
  expanded: boolean;
  glyph: DialIcon;
  glyphKey: string;
  handlers: ReturnType<typeof useDial>["knobHandlers"];
  knobRef: Ref<HTMLButtonElement>;
  label: string;
  lean: number;
  leanX: MotionValue<number>;
  leanY: MotionValue<number>;
  pressed: boolean;
  turn: MotionValue<number>;
}

const GLYPH_SWAP = { bounce: 0, duration: 0.28, type: "spring" } as const;

export const DialKnob = ({
  accessibleLabel,
  color,
  expanded,
  glyph: Glyph,
  glyphKey,
  handlers,
  knobRef,
  label,
  lean,
  leanX,
  leanY,
  pressed,
  turn,
}: DialKnobProps) => {
  const slide = (value: MotionValue<number>, em: number) => () =>
    `${String(value.get() * em * lean)}em`;

  const x = useTransform(slide(leanX, 1.5));
  const y = useTransform(slide(leanY, 1.5));
  const capX = useTransform(slide(leanX, 0.75));
  const capY = useTransform(slide(leanY, 0.75));
  const shadowX = useTransform(slide(leanX, 2.3));
  const shadowY = useTransform(slide(leanY, 2.3));
  const rotateX = useTransform(() => leanY.get() * -17 * lean);
  const rotateY = useTransform(() => leanX.get() * 17 * lean);

  return (
    <div className="absolute top-1/2 left-1/2 z-20 size-[16em] -translate-1/2">
      <motion.span
        aria-hidden
        className="absolute inset-[-0.2em] rounded-full bg-black/70 blur-[1.1em]"
        style={{ top: "0.8em", x: shadowX, y: shadowY }}
      />
      <motion.div
        className="absolute inset-0"
        animate={{ scale: pressed ? 0.965 : 1 }}
        transition={{ damping: 24, stiffness: 600, type: "spring" }}
        style={{ rotateX, rotateY, transformPerspective: 620, x, y }}
      >
        <Button
          ref={knobRef}
          data-slot="radial-dial-menu-knob"
          aria-label={accessibleLabel}
          aria-expanded={expanded}
          className="absolute inset-0 cursor-grab touch-none rounded-full outline-0 select-none focus-visible:outline-2 focus-visible:outline-offset-[0.5em] focus-visible:outline-white/80 active:cursor-grabbing"
          {...handlers}
        >
          <span
            aria-hidden
            className="absolute inset-0 rounded-full shadow-[0_0.4em_0.6em_-0.1em_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.8),inset_0_-0.2em_0.5em_rgb(0_0_0/0.2)]"
            style={{
              backgroundImage: `linear-gradient(135deg, ${color}, color-mix(in oklab, ${color} 72%, #2f2f3d))`,
            }}
          />
          <motion.span
            aria-hidden
            className="absolute inset-[0.8em] rounded-full border-[0.3em] border-dashed border-[color-mix(in_oklab,#5b6270_20%,transparent)]"
            style={{ rotate: turn }}
          />
          <motion.span
            aria-hidden
            className="absolute inset-[2.4em] rounded-full shadow-[0_0.2em_0.4em_rgb(0_0_0/0.14),0_0_0.1em_rgb(0_0_0/0.25),inset_0_1px_0_#fff]"
            style={{
              backgroundImage: `linear-gradient(135deg, color-mix(in oklab, ${color} 42%, #fbfcff), color-mix(in oklab, ${color} 84%, #a3adc0))`,
              x: capX,
              y: capY,
            }}
          >
            <motion.span
              className="absolute inset-0 rounded-full opacity-40"
              style={{
                backgroundImage:
                  "repeating-conic-gradient(from 0deg, transparent 0deg 2deg, rgb(0 0 0 / 0.1) 2deg 4deg)",
                rotate: turn,
              }}
            />
            <AnimatePresence initial={false}>
              <motion.span
                key={glyphKey}
                className="absolute inset-0 flex flex-col items-center justify-center text-gray-700"
                initial={{ filter: "blur(4px)", opacity: 0, scale: 0.6 }}
                animate={{ filter: "blur(0px)", opacity: 1, scale: 1 }}
                exit={{ filter: "blur(4px)", opacity: 0, scale: 0.6 }}
                transition={GLYPH_SWAP}
              >
                <Glyph className="size-[3em] opacity-85" strokeWidth={1.5} />
                {label ? (
                  <span className="mt-[0.35em] max-w-[8em] truncate text-[1.05em] leading-tight font-medium tracking-tight">
                    {label}
                  </span>
                ) : null}
              </motion.span>
            </AnimatePresence>
          </motion.span>
        </Button>
      </motion.div>
    </div>
  );
};
