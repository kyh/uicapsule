"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { Button } from "@base-ui/react/button";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { cn } from "cn";

import { usePlaneDrag } from "./use-plane-drag";

export interface FigSticker {
  art: ReactNode;
  height: number;
  id: string;
  label: string;
  rotate: number;
  round?: boolean;
  width: number;
  x: number;
  y: number;
}

const FACE = { height: 412, width: 360 };
const EDGE = 6;
const NUDGE = 12;

const KEEP_OUT = [
  { bottom: 264, left: 38, right: 322, top: 38 },
  { bottom: 312, left: 154, right: 334, top: 280 },
];

const settle = ({ height, width }: FigSticker, x: number, y: number) => {
  const left = Math.min(FACE.width - width - EDGE, Math.max(EDGE, x));
  const centre = left + width / 2;

  let top = y;

  for (const zone of KEEP_OUT) {
    const beside = centre <= zone.left || centre >= zone.right;

    if (!beside && top + height > zone.top && top < zone.bottom) {
      top = zone.bottom + 2;
    }
  }

  return { x: left, y: Math.min(FACE.height - height - EDGE, Math.max(EDGE, top)) };
};

const ARROWS = new Map([
  ["ArrowDown", { x: 0, y: NUDGE }],
  ["ArrowLeft", { x: -NUDGE, y: 0 }],
  ["ArrowRight", { x: NUDGE, y: 0 }],
  ["ArrowUp", { x: 0, y: -NUDGE }],
]);

const units = (value: number) => `calc(var(--spacing) * ${value.toFixed(2)})`;

interface StickerProps {
  depth: number;
  onGrab: () => void;
  onRelease: () => void;
  onStick: () => void;
  plane: RefObject<HTMLElement | null>;
  sticker: FigSticker;
}

const Sticker = ({ depth, onGrab, onRelease, onStick, plane, sticker }: StickerProps) => {
  const { height, label, round = false, width } = sticker;
  const still = useReducedMotion() ?? false;
  const startDrag = usePlaneDrag(plane, FACE.width);
  const x = useMotionValue(sticker.x);
  const y = useMotionValue(sticker.y);
  const lift = useSpring(0, { damping: 22, stiffness: 420 });
  const peel = useSpring(0, { damping: 24, stiffness: 320 });
  const swing = useSpring(0, { damping: 14, stiffness: 180 });
  const previous = useRef(sticker.x);
  const held = useRef(false);

  const small = Math.min(width, height);

  const cut = useTransform(peel, (value) =>
    value <= 0.01 ? 0 : (round ? 0.29 * small : 0) + value * small,
  );

  const spin = useTransform(swing, (value) => sticker.rotate + value);
  const scale = useTransform(lift, [0, 1], [1, 1.14]);
  const drop = useTransform(lift, (value) => units(1 + value * 9));
  const blur = useTransform(lift, (value) => units(1.5 + value * 7));
  const left = useTransform(x, units);
  const top = useTransform(y, units);

  const transform = useTransform(
    () => `translate(${left.get()}, ${top.get()}) rotate(${spin.get()}deg) scale(${scale.get()})`,
  );

  const filter = useTransform(
    () => `drop-shadow(${drop.get()} ${drop.get()} ${blur.get()} rgb(0 0 0 / 0.26))`,
  );

  const right = units(width);
  const bottom = units(height);
  const cutX = useTransform(cut, (value) => units(width - value));
  const cutY = useTransform(cut, (value) => units(height - value));
  const mirror = useTransform(cut, (value) => units(width + height - value));

  const face = useTransform(
    () => `polygon(0 0, ${right} 0, ${right} ${cutY.get()}, ${cutX.get()} ${bottom}, 0 ${bottom})`,
  );

  const flap = useTransform(
    () => `polygon(${right} ${cutY.get()}, ${right} ${bottom}, ${cutX.get()} ${bottom})`,
  );

  const fold = useTransform(
    () => `translate(${mirror.get()}, ${mirror.get()}) matrix(0, -1, -1, 0, 0, 0)`,
  );

  const stick = () => {
    const spot = settle(sticker, x.get(), y.get());

    const spring = still
      ? { duration: 0 }
      : { bounce: 0.25, duration: 0.45, type: "spring" as const };

    void animate(x, spot.x, spring);
    void animate(y, spot.y, spring);
    lift.set(0);
    peel.set(0);
    swing.set(0);
  };

  const nudge = (event: KeyboardEvent) => {
    const step = ARROWS.get(event.key);

    if (!step) {
      return;
    }

    event.preventDefault();
    onGrab();
    const spot = settle(sticker, x.get() + step.x, y.get() + step.y);
    x.set(spot.x);
    y.set(spot.y);
    onStick();
  };

  return (
    <motion.div
      data-slot="fig-sticker"
      className="absolute top-0 left-0"
      style={{ filter, height: bottom, transform, width: right, zIndex: depth }}
    >
      <Button
        aria-label={`${label} sticker, arrow keys move it`}
        onBlur={() => {
          peel.set(0);
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) {
            peel.set(0.4);
          }
        }}
        onKeyDown={nudge}
        onPointerDown={(event) => {
          const origin = { x: x.get(), y: y.get() };
          previous.current = origin.x;
          peel.set(0.5);
          startDrag(event, {
            onEnd: () => {
              held.current = false;
              stick();
              onStick();
              onRelease();
            },
            onMove: (offset) => {
              const nextX = origin.x + offset.x;
              x.set(nextX);
              y.set(origin.y + offset.y);
              swing.set(Math.max(-16, Math.min(16, (nextX - previous.current) * 3)));
              previous.current = nextX;
            },
            onStart: () => {
              held.current = true;
              onGrab();
              lift.set(1);
              peel.set(0.42);
            },
          });
        }}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") {
            peel.set(0.45);
          }
        }}
        onPointerLeave={() => {
          if (!held.current) {
            peel.set(0);
          }
        }}
        className={cn(
          "absolute inset-0 cursor-grab touch-none outline-0 focus-visible:outline-[length:--spacing(1.5)] focus-visible:outline-offset-[--spacing(2)] focus-visible:outline-[#2B6CB0] active:cursor-grabbing",
          round ? "rounded-full" : "rounded-[--spacing(6)]",
        )}
      >
        <motion.span className="absolute inset-0 block" style={{ clipPath: face }}>
          {sticker.art}
        </motion.span>
        <motion.span
          aria-hidden
          style={{ clipPath: flap, transform: fold }}
          className={cn(
            "pointer-events-none absolute inset-0 block origin-top-left bg-linear-to-tl from-[#fffdf6] to-[#b9b5a8] to-60%",
            round ? "rounded-full" : "rounded-[--spacing(6)]",
          )}
        />
      </Button>
    </motion.div>
  );
};

interface FigStickersProps {
  onGrabChange: (grabbed: boolean) => void;
  plane: RefObject<HTMLElement | null>;
  stickers: FigSticker[];
}

export const FigStickers = ({ onGrabChange, plane, stickers }: FigStickersProps) => {
  const [order, setOrder] = useState<string[]>([]);

  return stickers.map((sticker) => (
    <Sticker
      key={sticker.id}
      depth={order.indexOf(sticker.id) + 5}
      plane={plane}
      sticker={sticker}
      onGrab={() => {
        setOrder((ids) => [...ids.filter((id) => id !== sticker.id), sticker.id]);
        onGrabChange(true);
      }}
      onRelease={() => {
        onGrabChange(false);
      }}
      onStick={() => {
        onGrabChange(false);
      }}
    />
  ));
};

const Star = () => (
  <svg aria-hidden viewBox="0 0 45 45" className="size-full">
    <rect width="45" height="45" rx="8" fill="#fff" />
    <path
      d="M22.5 11.5 25.1 19.2 33.2 19.3 26.7 24.1 29.1 31.9 22.5 27.2 15.9 31.9 18.3 24.1 11.8 19.3 19.9 19.2Z"
      fill="#2B6CB0"
    />
  </svg>
);

const Ball = () => (
  <span className="block size-full rounded-full bg-[radial-gradient(circle_at_25%_25%,rgb(255_255_255/0.28)_5%,transparent_7%),linear-gradient(45deg,transparent_44%,rgb(0_0_0/0.25)_44%,rgb(0_0_0/0.25)_49%,transparent_49%)] bg-[#C05621]" />
);

const Slogan = () => (
  <span className="flex size-full items-center justify-center border-[length:--spacing(1)] border-white/20 bg-[#8B0000] text-center font-mono text-[length:--spacing(6)] leading-[1.35] font-bold tracking-[0.08em] text-[#F0E68C]">
    MACHINE
    <br />
    INTELLIGENCE
  </span>
);

export const defaultStickers: FigSticker[] = [
  {
    art: <Ball />,
    height: 40,
    id: "ball",
    label: "Orange ball",
    rotate: -10,
    round: true,
    width: 40,
    x: 20,
    y: 312,
  },
  {
    art: <Star />,
    height: 45,
    id: "star",
    label: "Blue star",
    rotate: 15,
    width: 45,
    x: 50,
    y: 297,
  },
  {
    art: <Slogan />,
    height: 30,
    id: "slogan",
    label: "Machine intelligence",
    rotate: -2,
    width: 60,
    x: 100,
    y: 346,
  },
];
