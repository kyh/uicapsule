"use client";

import type { ComponentProps, KeyboardEvent } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { motion } from "motion/react";

import { useKeypad } from "./keypad-context";
import { isMoveKey } from "./pose";
import type { KeyId } from "./pose";

const keyVariants = cva(
  "group/key relative block cursor-pointer touch-none rounded-(--key-radius) text-(--key-ink) select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--key-focus)",
  {
    defaultVariants: { tone: "light" },
    variants: {
      tone: {
        center:
          "[--key-face:color-mix(in_oklab,var(--key-color)_96%,black)] [--key-focus:#111] [--key-gleam:rgb(255_255_255/0.5)] [--key-rim:rgb(0_0_0/0.06)] [--key-side:color-mix(in_oklab,var(--key-color)_88%,black)]",
        dark: "[--key-face:var(--action-color)] [--key-focus:var(--action-color)] [--key-gleam:rgb(255_255_255/0.2)] [--key-rim:color-mix(in_oklab,var(--action-color)_70%,black)] [--key-side:color-mix(in_oklab,var(--action-color)_40%,black)]",
        light:
          "[--key-face:var(--key-color)] [--key-focus:#111] [--key-gleam:#fff] [--key-rim:rgb(0_0_0/0.06)] [--key-side:color-mix(in_oklab,var(--key-color)_91%,black)]",
      },
    },
  },
);

const PRESS = { damping: 60, stiffness: 1800, type: "spring" } as const;
const RELEASE = { damping: 17, mass: 0.7, stiffness: 620, type: "spring" } as const;

const isActivation = (event: KeyboardEvent) => event.key === "Enter" || event.key === " ";

interface KeyProps
  extends
    Omit<ComponentProps<typeof ButtonPrimitive>, "className" | "id">,
    VariantProps<typeof keyVariants> {
  className?: string;
  /** Share of the pad's travel this key sinks; small keys are shallower. */
  depth?: number;
  id: KeyId;
}

export const Key = ({ children, className, depth = 1, id, tone, ...props }: KeyProps) => {
  const { activate, held, nudge, press, reduceMotion, release, travel } = useKeypad();
  const down = held.includes(id);
  const sink = travel * depth;
  const moves = isMoveKey(id);
  const spring = down ? PRESS : RELEASE;
  const transition = reduceMotion ? { duration: 0 } : spring;

  return (
    <ButtonPrimitive
      data-slot="camera-keypad-key"
      data-key={id}
      data-pressed={down ? "" : undefined}
      {...props}
      className={cn(keyVariants({ tone }), className)}
      onBlur={() => {
        release(id);
      }}
      onClick={(event) => {
        if (!moves) {
          activate(id);
        } else if (event.detail === 0) {
          nudge(id);
        }
      }}
      onContextMenu={(event) => {
        event.preventDefault();
      }}
      onKeyDown={(event) => {
        if (!isActivation(event)) {
          return;
        }

        if (moves) {
          event.preventDefault();
        }

        if (!event.repeat) {
          press(id);
        }
      }}
      onKeyUp={(event) => {
        if (!isActivation(event)) {
          return;
        }

        if (moves) {
          event.preventDefault();
        }

        release(id);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        press(id);
      }}
      onLostPointerCapture={() => {
        release(id);
      }}
    >
      <span
        aria-hidden
        className="absolute inset-0 rounded-[inherit] bg-(--key-side) shadow-[0_1px_0_rgb(0_0_0/0.05),0_2px_5px_rgb(0_0_0/0.06)]"
        style={{ transform: `translateY(${String(sink)}px)` }}
      />
      <motion.span
        initial={false}
        animate={{ y: down ? sink : 0 }}
        transition={transition}
        className="absolute inset-0 flex items-center justify-center gap-1.5 rounded-[inherit] border border-(--key-rim) bg-(--key-face) bg-clip-padding shadow-[inset_0_1px_0_var(--key-gleam),inset_1px_0_0_rgb(255_255_255/0.2)] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:stroke-[1.75]"
      >
        <motion.span
          aria-hidden
          initial={false}
          animate={{ opacity: down ? 1 : 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.08 }}
          className="absolute -inset-px rounded-[inherit] bg-black/3 opacity-0 shadow-[inset_0_2px_3px_rgb(0_0_0/0.12)]"
        />
        <span className="relative flex items-center gap-1.5">{children}</span>
      </motion.span>
    </ButtonPrimitive>
  );
};
