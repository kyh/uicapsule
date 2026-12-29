"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { Eye, EyeOff, Wifi } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { MotionValue } from "motion/react";
import { cn } from "cn";

import { paintBrushedMetal } from "./brushed-metal";
import { SecretText } from "./secret-text";
import { useCardLight } from "./use-card-light";

const metalCardVariants = cva(
  "@container relative mx-auto w-[400px] max-w-full text-white select-none",
  {
    defaultVariants: { finish: "black" },
    variants: {
      finish: {
        black: "[--metal-edge:#3c3c40] [--metal-high:#1c1c1d] [--metal-low:#050505]",
        bronze: "[--metal-edge:#7b5a3c] [--metal-high:#46301f] [--metal-low:#150d07]",
        cobalt: "[--metal-edge:#41598f] [--metal-high:#1b2a50] [--metal-low:#060a17]",
        titanium: "[--metal-edge:#8c8c92] [--metal-high:#55555b] [--metal-low:#1f1f22]",
      },
    },
  },
);

export type MetalCardFinish = NonNullable<VariantProps<typeof metalCardVariants>["finish"]>;

const SLABS = [-1, -0.5, 0, 0.5, 1] as const;

export const NetworkMark = ({ className, ...props }: ComponentProps<"svg">) => (
  <svg
    aria-hidden
    className={cn("h-[5cqw] w-auto", className)}
    data-slot="network-mark"
    fill="currentColor"
    viewBox="0 0 46 20"
    {...props}
  >
    <path d="M6 0h10l-6 20H0z" />
    <path d="M21 0h10l-4.2 14h-10z" opacity="0.7" />
    <path d="M36 0h10l-2.4 8h-10z" opacity="0.4" />
  </svg>
);

const Chip = ({ sheen }: { sheen: MotionValue<string> }) => (
  <div className="relative h-[8cqw] w-[11.25cqw] overflow-hidden rounded-[1.5cqw] bg-linear-135 from-[#d4af37] via-[#f9d976] to-[#c99f2c] shadow-[inset_0_0.25cqw_0.75cqw_rgb(0_0_0/0.4),0_0_0_0.5px_rgb(0_0_0/0.5)]">
    <motion.div
      className="absolute inset-y-0 -left-[20cqw] w-[8cqw] -skew-x-12 bg-linear-to-r from-white/0 via-white/70 to-white/0"
      style={{ x: sheen }}
    />
    <svg
      aria-hidden
      className="absolute inset-0 size-full"
      fill="none"
      stroke="rgb(70 48 0 / 0.5)"
      strokeWidth="0.9"
      viewBox="0 0 45 32"
    >
      <rect height="13" rx="3.5" width="14" x="15.5" y="9.5" />
      <path d="M0 11h12a3.5 3.5 0 0 1 3.5 3.5M0 21h12a3.5 3.5 0 0 0 3.5-3.5M45 11H33a3.5 3.5 0 0 0-3.5 3.5M45 21H33a3.5 3.5 0 0 1-3.5-3.5M22.5 0v9.5M22.5 22.5V32" />
    </svg>
  </div>
);

const Face = ({
  children,
  className,
  grain,
  sheen,
  sheenX,
  ...props
}: ComponentProps<"div"> & { grain: number; sheen: number; sheenX: MotionValue<string> }) => (
  <div
    className={cn(
      "absolute inset-0 overflow-hidden rounded-[4cqw] bg-linear-145 from-(--metal-high) to-(--metal-low) shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1),inset_0_1px_0_rgb(255_255_255/0.2)] backface-hidden",
      className,
    )}
    {...props}
  >
    <div
      className="absolute inset-0 bg-(image:--metal-brush) bg-size-[100%_100%]"
      style={{ opacity: grain * 0.5 }}
    />
    <div className="absolute inset-0" style={{ opacity: sheen }}>
      <motion.div
        className="absolute -inset-y-1/4 left-0 w-[70cqw] -skew-x-12 bg-linear-to-r from-white/0 via-white/12 to-white/0"
        style={{ x: sheenX }}
      />
      <div className="absolute inset-0 mask-(--metal-brush) mask-size-[100%_100%]">
        <motion.div
          className="absolute -inset-y-1/4 left-[10cqw] w-[50cqw] -skew-x-12 bg-linear-to-r from-white/0 via-white to-white/0"
          style={{ x: sheenX }}
        />
      </div>
    </div>
    {children}
  </div>
);

const Detail = ({ children, label }: { children: ReactNode; label: string }) => (
  <div className="flex min-w-0 flex-col gap-[1cqw]">
    <span className="text-[max(2.25cqw,8px)] leading-[1.3] font-semibold tracking-[0.16em] text-[#98989f] uppercase">
      {label}
    </span>
    <span className="truncate text-[3.5cqw] leading-[1.3] font-medium tracking-[0.07em] uppercase text-shadow-[0_1px_2px_rgb(0_0_0/0.8)]">
      {children}
    </span>
  </div>
);

export interface MetalCardProps extends VariantProps<typeof metalCardVariants> {
  cvv?: string;
  defaultFlipped?: boolean;
  defaultRevealed?: boolean;
  drift?: boolean;
  expiry?: string;
  flipped?: boolean;
  grain?: number;
  hideLabel?: string;
  holder?: string;
  network?: ReactNode;
  number?: string;
  onFlippedChange?: (flipped: boolean) => void;
  onRevealedChange?: (revealed: boolean) => void;
  revealed?: boolean;
  revealLabel?: string;
  sheen?: number;
  tier?: ReactNode;
  tilt?: number;
}

const describeCard = (
  isRevealed: boolean,
  details: { cvv: string; expiry: string; holder: string; number: string },
) => {
  const { cvv, expiry, holder, number } = details;

  return isRevealed
    ? `Card number ${number}, expires ${expiry}, security code ${cvv}, card holder ${holder}`
    : `Card ending in ${number.replaceAll(/\s/gu, "").slice(-4)}, card holder ${holder}. Details hidden`;
};

const RevealToggle = ({
  hideLabel,
  isRevealed,
  onChange,
  revealLabel,
}: {
  hideLabel: string;
  isRevealed: boolean;
  onChange: (revealed: boolean) => void;
  revealLabel: string;
}) => {
  const Icon = isRevealed ? EyeOff : Eye;

  return (
    <Toggle
      aria-label={revealLabel}
      className="mx-auto mt-9 flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#101116] px-4 text-[13px] font-medium text-[#b4b4bb] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)] outline-0 transition-[background-color,color,scale] duration-150 hover:bg-[#1e1f25] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white active:scale-[0.97]"
      data-slot="metal-card-reveal"
      onPressedChange={onChange}
      pressed={isRevealed}
    >
      <Icon aria-hidden size={15} strokeWidth={2} />
      <span aria-hidden className="grid text-left *:[grid-area:1/1]">
        <span className={cn(isRevealed && "invisible")}>{revealLabel}</span>
        <span className={cn(!isRevealed && "invisible")}>{hideLabel}</span>
      </span>
    </Toggle>
  );
};

export const MetalCard = ({
  className,
  cvv = "123",
  defaultFlipped = false,
  defaultRevealed = false,
  drift = false,
  expiry = "12/99",
  finish,
  flipped,
  grain = 0.4,
  hideLabel = "Hide details",
  holder = "Marlowe Finch",
  network,
  number = "0000 1234 5678 0000",
  onFlippedChange,
  onRevealedChange,
  revealed,
  revealLabel = "Show details",
  sheen = 0.6,
  tier = "Platinum",
  tilt = 15,
  ...props
}: MetalCardProps & Omit<ComponentProps<"div">, keyof MetalCardProps>) => {
  const isReduced = useReducedMotion() === true;
  const [flippedState, setFlippedState] = useState(defaultFlipped);
  const [revealedState, setRevealedState] = useState(defaultRevealed);
  const isFlipped = flipped ?? flippedState;
  const isRevealed = revealed ?? revealedState;
  const sceneRef = useRef<HTMLDivElement>(null);

  const light = useCardLight({
    drift,
    flipped: isFlipped,
    isReduced,
    revealed: isRevealed,
    sceneRef,
    tilt,
  });

  useEffect(() => {
    sceneRef.current?.style.setProperty("--metal-brush", paintBrushedMetal());
  }, []);

  return (
    <div className={cn(metalCardVariants({ finish }), className)} {...props} data-slot="metal-card">
      <div className="relative aspect-[8/5] w-full perspective-[300cqw]" ref={sceneRef}>
        <motion.div
          aria-hidden
          className="absolute inset-0 transform-3d"
          data-flipped={isFlipped ? "" : undefined}
          data-slot="metal-card-object"
          style={{ rotateX: light.pitch, rotateY: light.yaw, scale: light.scale }}
        >
          <div className="absolute inset-0 rounded-[4cqw] shadow-[0_5cqw_10cqw_-2.5cqw_rgb(0_0_0/0.8)]" />
          {SLABS.map((depth) => (
            <div
              className="absolute inset-0 rounded-[4cqw] bg-(--metal-edge)"
              key={depth}
              style={{ transform: `translateZ(${String(depth * 0.4)}cqw)` }}
            />
          ))}
          <Face
            className="[transform:translateZ(0.45cqw)]"
            data-slot="metal-card-front"
            grain={grain}
            sheen={sheen}
            sheenX={light.frontSheen}
          >
            <div className="relative flex size-full flex-col justify-between p-[7cqw]">
              <div className="flex items-start justify-between">
                <Chip sheen={light.frontSheen} />
                <Wifi className="size-[6cqw] rotate-90 opacity-60" />
              </div>
              <SecretText
                className="mt-[5cqw] font-medium drop-shadow-[0_0.5cqw_0.75cqw_rgb(0_0_0/0.8)]"
                keepLast={4}
                revealed={isRevealed}
                size={5.5}
                value={number}
              />
              <div className="flex items-end justify-between gap-[4cqw]">
                <div className="min-w-0 flex-1">
                  <Detail label="Card Holder">{holder}</Detail>
                </div>
                <div className="w-[21cqw]">
                  <Detail label="Expires">
                    <SecretText
                      className="align-top leading-[1.3]"
                      revealed={isRevealed}
                      value={expiry}
                    />
                  </Detail>
                </div>
                <div className="opacity-90">{network ?? <NetworkMark />}</div>
              </div>
            </div>
          </Face>
          <Face
            className="[transform:rotateY(180deg)_translateZ(0.45cqw)]"
            data-slot="metal-card-back"
            grain={grain}
            sheen={sheen}
            sheenX={light.backSheen}
          >
            <div className="relative flex size-full flex-col py-[7cqw]">
              <div className="mt-[2.5cqw] h-[11.25cqw] w-full bg-black bg-[repeating-linear-gradient(90deg,transparent_0_2px,rgb(255_255_255/0.03)_2px_4px)]" />
              <div className="mt-[7cqw] flex flex-col gap-[2cqw] px-[7cqw]">
                <span className="text-[max(2.25cqw,8px)] leading-[1.3] font-semibold tracking-[0.16em] text-[#98989f] uppercase">
                  Security Code
                </span>
                <div className="flex w-fit items-center gap-[2.5cqw] rounded-[1.5cqw] bg-white/10 px-[3.75cqw] py-[2.5cqw] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]">
                  <SecretText
                    className="font-mono"
                    maxWidth={40}
                    revealed={isRevealed}
                    size={4}
                    value={cvv}
                  />
                  <span className="text-[max(2.5cqw,8px)] leading-none text-[#98989f]">(CVV)</span>
                </div>
              </div>
              <div className="mt-auto flex items-center gap-[2cqw] px-[7cqw] opacity-60">
                {network ?? <NetworkMark className="h-[3.6cqw]" />}
                <span className="text-[4cqw] leading-none font-extrabold uppercase italic">
                  {tier}
                </span>
              </div>
            </div>
          </Face>
        </motion.div>
        <Button
          aria-label={isFlipped ? "Turn card to the front" : "Turn card to the back"}
          className="absolute inset-0 cursor-pointer touch-pan-y rounded-[4cqw] outline-0 focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-white"
          data-slot="metal-card-flip"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const isLeft = event.detail > 0 && event.clientX < rect.left + rect.width / 2;

            light.turnToward(isLeft ? -1 : 1);
            setFlippedState(!isFlipped);
            onFlippedChange?.(!isFlipped);
          }}
          onPointerCancel={() => {
            light.setPressed(false);
          }}
          onPointerDown={() => {
            light.setPressed(true);
          }}
          onPointerLeave={() => {
            light.setPressed(false);
          }}
          onPointerUp={() => {
            light.setPressed(false);
          }}
        />
      </div>
      <RevealToggle
        hideLabel={hideLabel}
        isRevealed={isRevealed}
        onChange={(next) => {
          setRevealedState(next);
          onRevealedChange?.(next);
        }}
        revealLabel={revealLabel}
      />
      <p className="sr-only">{describeCard(isRevealed, { cvv, expiry, holder, number })}</p>
    </div>
  );
};
