"use client";

import { useState } from "react";
import type { ComponentProps } from "react";
import { Button } from "@base-ui/react/button";
import { Toggle } from "@base-ui/react/toggle";
import { useMotionValueEvent } from "motion/react";
import { cn } from "cn";

import type { Performer, TransportMode } from "./performer";

const STEPS = 16;

const KEY =
  "flex h-11 flex-1 cursor-pointer items-center justify-center rounded-[0.6em] bg-linear-to-b from-[#333] to-[#222] text-[#7d7d7d] shadow-[0_0.2em_0_#000,0_0.4em_0.4em_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.1)] outline-0 transition-[translate,box-shadow,color,filter] duration-100 hover:brightness-115 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80 active:translate-y-0.5 active:from-[#1a1a1a] active:to-[#1a1a1a] active:text-(--accent) active:shadow-[inset_0_0.2em_0.4em_rgb(0_0_0/0.6)] data-pressed:translate-y-0.5 data-pressed:from-[#1a1a1a] data-pressed:to-[#1a1a1a] data-pressed:text-(--accent) data-pressed:shadow-[inset_0_0.2em_0.4em_rgb(0_0_0/0.6)]";

const Triangle = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 12 12" className={cn("size-[1.3em] fill-current", className)}>
    <path d="M1.5 0.8v10.4L11 6z" />
  </svg>
);

interface StepLightsProps {
  color: string;
  performer: Performer;
  running: boolean;
}

const StepLights = ({ color, performer, running }: StepLightsProps) => {
  const [step, setStep] = useState(0);

  useMotionValueEvent(performer.position, "change", (position) => {
    setStep(Math.min(STEPS - 1, Math.floor(position * STEPS)));
  });

  return (
    <div aria-hidden className="flex w-full justify-between px-0.5">
      {Array.from({ length: STEPS }, (_, index) => (
        <span
          key={index}
          className="size-1 rounded-full bg-[#2c2c2e] shadow-[inset_0_1px_1px_rgb(0_0_0/0.8)] transition-colors duration-300 data-lit:duration-0"
          data-lit={running && index === step ? "" : undefined}
          style={
            running && index === step
              ? { backgroundColor: color, boxShadow: `0 0 calc(0.6em * var(--glow)) ${color}` }
              : undefined
          }
        />
      ))}
    </div>
  );
};

interface TransportProps {
  color: string;
  label: string;
  mode: TransportMode;
  performer: Performer;
  recordColor: string;
  sound: boolean;
  soundLabel: string;
}

export const Transport = ({
  color,
  label,
  mode,
  performer,
  recordColor,
  sound,
  soundLabel,
  className,
  ...props
}: TransportProps & Omit<ComponentProps<"div">, keyof TransportProps>) => {
  const writing = mode === "recording" || mode === "overdub";

  return (
    <div
      data-slot="midi-controller-transport"
      {...props}
      className={cn("flex w-full flex-col", className)}
    >
      <StepLights
        color={writing ? recordColor : color}
        performer={performer}
        running={mode !== "idle"}
      />
      <div className="mt-3 mb-2 flex items-center justify-between">
        <span className="text-[0.9em] font-bold tracking-[0.11em] text-[#7a7a7a] uppercase [text-shadow:0_-1px_0_#000]">
          {label}
        </span>
        <Toggle
          data-slot="midi-controller-sound"
          pressed={sound}
          onPressedChange={(on) => {
            if (on) {
              performer.unmute();
            } else {
              performer.mute();
            }
          }}
          className="group/sound relative flex cursor-pointer items-center gap-1.5 rounded-[0.2em] text-[0.9em] font-bold tracking-[0.11em] text-[#7a7a7a] uppercase outline-0 transition-colors duration-150 [text-shadow:0_-1px_0_#000] after:absolute after:-inset-x-3 after:-top-3 after:-bottom-1.5 hover:text-[#a5a5a5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/80 data-pressed:text-[#a5a5a5]"
        >
          {soundLabel}
          <span
            aria-hidden
            className="h-2.5 w-4.5 rounded-full bg-[#0a0a0a] shadow-[inset_0_1px_0.2em_rgb(0_0_0/0.9),0_1px_0_rgb(255_255_255/0.06)]"
          >
            <span className="block size-2.5 rounded-full bg-linear-to-b from-[#555] to-[#333] shadow-[0_1px_0.2em_rgb(0_0_0/0.8)] transition-[translate] duration-150 group-data-pressed/sound:translate-x-2 group-data-pressed/sound:from-(--accent) group-data-pressed/sound:to-(--accent)" />
          </span>
        </Toggle>
      </div>
      <div className="flex w-full gap-3">
        <Button
          aria-label="Back to start"
          className={KEY}
          onClick={() => {
            performer.rewind();
          }}
        >
          <Triangle className="-scale-x-100" />
        </Button>
        <Toggle
          aria-label="Play"
          className={KEY}
          pressed={mode === "playing" || mode === "overdub"}
          onPressedChange={() => {
            performer.togglePlay();
          }}
        >
          <Triangle />
        </Toggle>
        <Toggle
          aria-label="Record"
          className={cn(
            KEY,
            "group/rec text-(--record) active:text-(--record) data-pressed:from-[#4a0808] data-pressed:to-[#300505] data-pressed:text-[#ffaaaa] data-pressed:shadow-[inset_0_0_1em_var(--record)]",
          )}
          pressed={writing}
          onPressedChange={() => {
            performer.toggleRecord();
          }}
        >
          <span className="size-[0.7em] rounded-full bg-current shadow-[0_0_0.4em_currentColor] group-data-pressed/rec:animate-pulse motion-reduce:animate-none" />
        </Toggle>
      </div>
    </div>
  );
};
