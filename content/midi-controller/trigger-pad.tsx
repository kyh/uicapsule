"use client";

import { useRef } from "react";
import type { ComponentProps, PointerEvent } from "react";
import { Button } from "@base-ui/react/button";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import type { PadDeck, Performer } from "./performer";

import { useGlide } from "./use-lane";

const KEY_VELOCITY = 0.85;

const strikeOf = (event: PointerEvent<HTMLElement>) => {
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  const reach = Math.hypot((x - 0.5) * 2, (y - 0.5) * 2);
  const pressed = event.pointerType === "pen" ? event.pressure : 1 - Math.min(1, reach) * 0.7;

  return { origin: { x, y }, velocity: Math.max(0.2, pressed) };
};

interface TriggerPadProps {
  color: string;
  deck: PadDeck;
  index: number;
  performer: Performer;
}

/** Struck in the middle it is loud, near an edge it is soft. */
export const TriggerPad = ({
  color,
  deck,
  index,
  performer,
  className,
  ...props
}: TriggerPadProps & Omit<ComponentProps<"button">, keyof TriggerPadProps>) => {
  const down = useRef(false);
  const press = useGlide(deck.press, 1400, 60);
  const y = useTransform(() => `${String(press.get() * 0.3)}em`);
  const lit = useTransform(() => Math.min(1, deck.level.get() * 1.6));
  const halo = useTransform(() => deck.level.get() ** 1.4);

  const bloom = useTransform(
    () =>
      `radial-gradient(90% 70% at ${String(deck.originX.get() * 100)}% ${String(deck.originY.get() * 100)}%, rgb(255 255 255 / ${String(0.34 * deck.level.get())}), transparent)`,
  );

  const lift = () => {
    if (down.current) {
      down.current = false;
      performer.lift(index);
    }
  };

  const strike = (velocity: number, origin?: { x: number; y: number }) => {
    down.current = true;
    performer.hit(index, velocity, origin);
  };

  return (
    <Button
      data-slot="midi-controller-pad"
      aria-label={`Pad ${String(index + 1)}`}
      {...props}
      className={cn(
        "group/pad relative cursor-pointer touch-manipulation rounded-[0.8em] outline-0 before:absolute before:inset-0 before:translate-y-[0.3em] before:rounded-[0.8em] before:bg-black before:shadow-[0_0.2em_0.5em_rgb(0_0_0/0.4)]",
        className,
      )}
      onPointerDown={(event) => {
        if (event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          const { origin, velocity } = strikeOf(event);
          strike(velocity, origin);
        }
      }}
      onPointerUp={lift}
      onPointerCancel={lift}
      onBlur={lift}
      onKeyDown={(event) => {
        if ((event.key === "Enter" || event.key === " ") && !event.repeat) {
          strike(KEY_VELOCITY);
        }
      }}
      onKeyUp={lift}
    >
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-[0.8em]"
        style={{
          backgroundColor: color,
          boxShadow: `0 0 calc(2.4em * var(--glow)) color-mix(in oklab, ${color} 65%, transparent)`,
          opacity: halo,
          y,
        }}
      />
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-[0.8em] bg-[#2a2a2a] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] transition-[background-color] duration-150 group-hover/pad:bg-[#303030] group-focus-visible/pad:outline-2 group-focus-visible/pad:outline-offset-2 group-focus-visible/pad:outline-white/80"
        style={{ y }}
      >
        <motion.span
          className="absolute inset-0 rounded-[0.8em] shadow-[inset_0_0.2em_0.5em_rgb(0_0_0/0.3)]"
          style={{ backgroundColor: color, opacity: lit }}
        />
        <motion.span
          className="absolute inset-0 rounded-[0.8em]"
          style={{ backgroundImage: bloom }}
        />
      </motion.span>
    </Button>
  );
};
