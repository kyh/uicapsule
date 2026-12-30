"use client";

import { Button } from "@base-ui/react/button";
import { mergeProps } from "@base-ui/react/merge-props";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { motion, useReducedMotion } from "motion/react";
import { useMemo, useRef } from "react";
import type { ComponentProps } from "react";

import { Leaf, ringTops, Sheet, SheetContext } from "./binder-leaf";
import type { BinderSide, RenderPage } from "./binder-leaf";
import { leafKey, PERSPECTIVE } from "./leaf-engine";
import { DEFAULT_SLICES, useLeafTurns } from "./use-leaf-turns";

export type { BinderSide, RenderPage } from "./binder-leaf";

const ringVariants = cva(
  "absolute left-1/2 h-2 w-12 -translate-x-1/2 rounded shadow-[0_3px_4px_rgba(0,0,0,0.15),inset_0_1px_1px_rgba(255,255,255,0.8)]",
  {
    defaultVariants: { metal: "silver" },
    variants: {
      metal: {
        black:
          "bg-[linear-gradient(90deg,#3b3836_0%,#8b8580_30%,#23211f_80%,#171514_100%)] shadow-[0_3px_4px_rgba(0,0,0,0.25),inset_0_1px_1px_rgba(255,255,255,0.3)]",
        brass: "bg-[linear-gradient(90deg,#c9a15c_0%,#fbeec8_30%,#a97f3b_80%,#8c6529_100%)]",
        silver: "bg-[linear-gradient(90deg,#d5d1cc_0%,#fcfbfa_30%,#b8b3ae_80%,#9e9a95_100%)]",
      },
    },
  },
);

export type RingMetal = NonNullable<VariantProps<typeof ringVariants>["metal"]>;

interface CornerProps {
  disabled: boolean;
  label: string;
  onPeek: (amount: number) => void;
  onTurn: () => void;
  side: BinderSide;
}

const Corner = ({ disabled, label, onPeek, onTurn, side }: CornerProps) => (
  <Button
    aria-label={label}
    className={cn(
      "absolute bottom-0 z-20 size-16 cursor-pointer outline-0 outline-offset-[-6px] outline-(--accent) focus-visible:outline-2 disabled:pointer-events-none",
      side === "left" ? "left-0 rounded-bl" : "right-0 rounded-br-xl",
    )}
    data-slot="binder-corner"
    disabled={disabled}
    onClick={onTurn}
    onPointerEnter={(event) => {
      if (event.pointerType === "mouse") {
        onPeek(1);
      }
    }}
    onPointerLeave={() => {
      onPeek(0);
    }}
  />
);

export interface RingBinderProps {
  /** How many stops the binder opens at. */
  count: number;
  /** The stop it is open at. */
  value: number;
  onValueChange: (value: number) => void;
  renderPage: RenderPage;
  /** Shows only the right-hand page, with the rings along its left edge. */
  single?: boolean;
  pageWidth?: number;
  pageHeight?: number;
  rings?: number;
  metal?: RingMetal;
  /** How far the free edge of a leaf runs ahead of the bound edge. */
  curl?: number;
  /** Seconds one leaf takes to cross. */
  duration?: number;
  /** Most leaves shown turning when a jump covers more than one stop. */
  riffle?: number;
  /** Strips each leaf bends in. */
  slices?: number;
  /** Lifts a corner without turning it. */
  peek?: BinderSide | null;
  nextLabel?: string;
  previousLabel?: string;
}

/**
 * Two stacks of paper on rings. Drag a page across the spine, press a corner, or change `value`;
 * every leaf in the air can be caught, reversed or overtaken.
 */
export const RingBinder = ({
  count,
  value,
  onValueChange,
  renderPage,
  single = false,
  pageWidth = 500,
  pageHeight = 700,
  rings = 6,
  metal = "silver",
  curl,
  duration,
  riffle,
  slices = DEFAULT_SLICES,
  peek = null,
  nextLabel = "Next page",
  previousLabel = "Previous page",
  className,
  style,
  ...props
}: RingBinderProps & Omit<ComponentProps<"div">, keyof RingBinderProps | "children">) => {
  const reduced = useReducedMotion() ?? false;
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const ringsRef = useRef<HTMLDivElement>(null);
  const spine = single ? 0 : pageWidth;

  const { bind, engine, lift, stops, turn, turning } = useLeafTurns(
    {
      count,
      curl,
      duration,
      onValueChange,
      pageHeight,
      pageWidth,
      peek,
      riffle,
      single,
      slices,
      spine,
      value,
    },
    { left, right, rings: ringsRef },
  );

  const first = stops[0] ?? value;
  const last = stops.at(-1) ?? value;

  const sheet = useMemo(
    () => ({ height: pageHeight, rings, width: pageWidth }),
    [pageHeight, pageWidth, rings],
  );

  const pageMotion = {
    animate: { opacity: 1 },
    initial: reduced ? { opacity: 0 } : false,
  };

  return (
    <SheetContext value={sheet}>
      <div
        {...mergeProps<"div">(bind, props)}
        data-slot="ring-binder"
        data-turning={turning ? "" : undefined}
        className={cn("relative touch-pan-y select-none", className)}
        style={{ height: pageHeight, width: single ? pageWidth : pageWidth * 2, ...style }}
      >
        <div
          aria-hidden
          className="absolute inset-0 rounded-[4px_12px_12px_4px] bg-(--paper) shadow-[0_20px_40px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.04),20px_20px_60px_rgba(0,0,0,0.05)]"
        />
        <div
          aria-hidden
          className="absolute -bottom-1 -right-1.5 top-1 w-10 rounded-r-xl bg-[linear-gradient(to_right,var(--paper-fold),#f2efea_50%,#dcd7d0)] shadow-[2px_2px_5px_rgba(0,0,0,0.05)]"
        />
        {single ? null : (
          <motion.div
            key={`left-${first}`}
            {...pageMotion}
            className="absolute inset-y-0 left-0"
            data-slot="binder-page"
            inert={turning}
            style={{ width: pageWidth }}
          >
            <Sheet side="left">{renderPage(first, "left", true)}</Sheet>
          </motion.div>
        )}
        <motion.div
          key={`right-${last}`}
          {...pageMotion}
          className="absolute inset-y-0"
          data-slot="binder-page"
          inert={turning}
          style={{ left: spine, width: pageWidth }}
        >
          <Sheet side="right">{renderPage(last, "right", true)}</Sheet>
        </motion.div>
        <div
          ref={left}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 origin-right rounded-l bg-[linear-gradient(to_left,rgba(60,42,30,0.05),rgba(60,42,30,0.18)_62%,transparent)] opacity-0"
          style={{ left: spine - pageWidth, width: pageWidth }}
        />
        <div
          ref={right}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 origin-left rounded-r-xl bg-[linear-gradient(to_right,rgba(60,42,30,0.05),rgba(60,42,30,0.2)_62%,transparent)] opacity-0"
          style={{ left: spine, width: pageWidth }}
        />
        <div
          className="pointer-events-none absolute inset-0 z-10 [transform-style:preserve-3d]"
          style={{ perspective: PERSPECTIVE, perspectiveOrigin: "50% 50%" }}
        >
          <div className="absolute inset-y-0 [transform-style:preserve-3d]" style={{ left: spine }}>
            {stops.slice(1).map((b, index) => {
              const a = stops[index] ?? 0;

              return (
                <Leaf
                  key={leafKey(a, b)}
                  a={a}
                  b={b}
                  engine={engine}
                  renderPage={renderPage}
                  slices={slices}
                />
              );
            })}
          </div>
        </div>
        <div
          ref={ringsRef}
          aria-hidden
          data-slot="binder-rings"
          className="pointer-events-none absolute inset-y-0 z-10 w-16 -translate-x-1/2"
          style={{ left: spine }}
        >
          {ringTops(rings, pageHeight).map((top) => (
            <span
              key={top}
              className={cn(ringVariants({ metal }), "-translate-y-1/2")}
              style={{ top }}
            />
          ))}
        </div>
        <Corner
          disabled={value <= 0}
          label={previousLabel}
          side="left"
          onPeek={(amount) => {
            lift("left", amount);
          }}
          onTurn={() => {
            turn(value - 1);
          }}
        />
        <Corner
          disabled={value >= count - 1}
          label={nextLabel}
          side="right"
          onPeek={(amount) => {
            lift("right", amount);
          }}
          onTurn={() => {
            turn(value + 1);
          }}
        />
      </div>
    </SheetContext>
  );
};
