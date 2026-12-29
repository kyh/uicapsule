"use client";

import { useEffect, useReducer } from "react";
import type { ComponentProps } from "react";
import { useReducedMotion } from "motion/react";

import { MetalCard } from "./metal-card";
import type { MetalCardFinish } from "./metal-card";

export const controls = {
  holder: { default: "Marlowe Finch", group: "Card", label: "Card holder", type: "text" },
  number: { default: "0000 1234 5678 0000", group: "Card", label: "Number", type: "text" },
  expiry: { default: "12/99", group: "Card", label: "Expires", type: "text" },
  cvv: { default: "123", group: "Card", label: "Security code", type: "text" },
  finish: {
    default: "black",
    group: "Card",
    label: "Finish",
    options: [
      { label: "Black", value: "black" },
      { label: "Titanium", value: "titanium" },
      { label: "Bronze", value: "bronze" },
      { label: "Cobalt", value: "cobalt" },
    ],
    type: "select",
  },
  width: {
    default: 600,
    group: "Card",
    label: "Width",
    max: 760,
    min: 280,
    step: 10,
    type: "number",
  },
  sheen: {
    default: 0.6,
    group: "Light",
    label: "Sheen",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  grain: {
    default: 0.4,
    group: "Light",
    label: "Brushing",
    max: 1,
    min: 0,
    step: 0.05,
    type: "number",
  },
  glow: { default: "#3a64ff", group: "Light", label: "Glow", type: "color" },
  background: { default: "#000000", group: "Light", label: "Background", type: "color" },
  tilt: { default: 15, group: "Motion", label: "Tilt", max: 30, min: 0, step: 1, type: "number" },
  drift: { default: true, group: "Motion", label: "Drift when idle", type: "boolean" },
  autoplay: { default: true, group: "Motion", label: "Show off by itself", type: "boolean" },
} as const;

interface PreviewProps {
  autoplay: boolean;
  background: string;
  cvv: string;
  drift: boolean;
  expiry: string;
  finish: MetalCardFinish;
  glow: string;
  grain: number;
  holder: string;
  number: string;
  sheen: number;
  tilt: number;
  width: number;
}

const IDLE_MS = 7000;

const TOUR = [
  { hold: 1500, state: { flipped: false, revealed: false } },
  { hold: 2600, state: { flipped: false, revealed: true } },
  { hold: 2300, state: { flipped: true, revealed: true } },
  { hold: 1500, state: { flipped: true, revealed: false } },
  { hold: 1300, state: { flipped: false, revealed: false } },
] as const;

interface CardState {
  flipped: boolean;
  revealed: boolean;
}

const mergeState = (state: CardState, change: Partial<CardState>) => ({ ...state, ...change });

const DemoCard = ({
  autoplay,
  ...props
}: ComponentProps<typeof MetalCard> & { autoplay: boolean }) => {
  const isReduced = useReducedMotion() === true;
  const [state, change] = useReducer(mergeState, { flipped: false, revealed: false });

  useEffect(() => {
    if (!autoplay || isReduced) {
      return () => null;
    }

    let timer: ReturnType<typeof setTimeout>;

    const play = (step: number) => {
      const beat = TOUR[step % TOUR.length] ?? TOUR[0];

      change(beat.state);
      timer = setTimeout(() => {
        play(step + 1);
      }, beat.hold);
    };

    const yieldToUser = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        play(0);
      }, IDLE_MS);
    };

    const events = ["pointerdown", "pointermove", "keydown"] as const;

    play(0);

    for (const name of events) {
      window.addEventListener(name, yieldToUser, true);
    }

    return () => {
      clearTimeout(timer);

      for (const name of events) {
        window.removeEventListener(name, yieldToUser, true);
      }
    };
  }, [autoplay, isReduced]);

  return (
    <div className="relative w-full pt-19">
      <MetalCard
        {...props}
        flipped={state.flipped}
        onFlippedChange={(flipped) => {
          change({ flipped });
        }}
        onRevealedChange={(revealed) => {
          change({ revealed });
        }}
        revealed={state.revealed}
      />
    </div>
  );
};

const Preview = ({
  autoplay = controls.autoplay.default,
  background = controls.background.default,
  cvv = controls.cvv.default,
  drift = controls.drift.default,
  expiry = controls.expiry.default,
  finish = controls.finish.default,
  glow = controls.glow.default,
  grain = controls.grain.default,
  holder = controls.holder.default,
  number = controls.number.default,
  sheen = controls.sheen.default,
  tilt = controls.tilt.default,
  width = controls.width.default,
}: Partial<PreviewProps>) => (
  <main
    className="relative flex h-dvh items-center justify-center overflow-hidden px-6 font-[Inter,ui-sans-serif,system-ui,sans-serif]"
    style={{ backgroundColor: background }}
  >
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;0,600;1,800&display=swap"
      precedence="default"
      rel="stylesheet"
    />
    <div
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-1/2 size-[900px] -translate-1/2 opacity-[0.13]"
      style={{ background: `radial-gradient(closest-side, ${glow}, transparent)` }}
    />
    <DemoCard
      autoplay={autoplay}
      cvv={cvv}
      drift={drift}
      expiry={expiry}
      finish={finish}
      grain={grain}
      holder={holder}
      number={number}
      sheen={sheen}
      style={{ width }}
      tilt={tilt}
    />
  </main>
);

export default Preview;
