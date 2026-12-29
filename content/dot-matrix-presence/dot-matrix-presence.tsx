"use client";

import { useRef } from "react";
import type { ComponentProps } from "react";
import { cn } from "cn";

import type { PresenceState } from "./presence-fields";
import { PresenceMatrix } from "./presence-matrix";
import type { PresenceMatrixProps, PresenceReading } from "./presence-matrix";

export { presenceStates } from "./presence-fields";

export type { PresenceState } from "./presence-fields";

export { PresenceMatrix } from "./presence-matrix";

const READOUT_MS = 90;

const DEFAULT_LABELS = {
  idle: "Idle",
  listening: "Listening",
  speaking: "Speaking",
  thinking: "Thinking",
} satisfies Record<PresenceState, string>;

const pad = (value: number, length: number) => String(value).padStart(length, "0");

const write = (element: HTMLElement | null, text: string) => {
  if (element !== null) {
    element.textContent = text;
  }
};

export interface DotMatrixPresenceProps extends Partial<PresenceMatrixProps> {
  /** Color of the live status light. */
  accent?: string;
  /** Words shown and announced for each state. */
  labels?: Record<PresenceState, string>;
  /** Name in the top readout. */
  name?: string;
  /** Show the readout rows above and below the matrix. */
  readouts?: boolean;
  /** Small tag on the frame's top edge. Empty hides it. */
  tag?: string;
}

export const DotMatrixPresence = ({
  accent = "#ff3300",
  blink,
  className,
  color,
  columns,
  followPointer,
  gazeReach,
  glow,
  labels = DEFAULT_LABELS,
  level,
  morphDuration,
  name = "Omni-01",
  onPoke,
  onReading,
  readouts = true,
  ringSize,
  ringWeight,
  scanlines,
  speed,
  state = "idle",
  tag = "Ref. 26-B // Kinetic AI",
  voiceGain,
  ...props
}: DotMatrixPresenceProps & Omit<ComponentProps<"div">, keyof DotMatrixPresenceProps>) => {
  const gazeRef = useRef<HTMLSpanElement>(null);
  const levelRef = useRef<HTMLSpanElement>(null);
  const litRef = useRef<HTMLSpanElement>(null);
  const reportedAt = useRef(0);

  const report = (reading: PresenceReading) => {
    onReading?.(reading);

    const now = performance.now();

    if (now - reportedAt.current < READOUT_MS) {
      return;
    }

    reportedAt.current = now;
    write(gazeRef.current, reading.gaze.map((cell) => pad(cell, 2)).join(","));
    write(levelRef.current, reading.level.toFixed(2));
    write(litRef.current, `${pad(reading.lit, 3)}/${reading.total}`);
  };

  return (
    <div
      data-slot="dot-matrix-presence"
      {...props}
      data-state={state}
      className={cn(
        "relative flex w-full flex-col gap-3 border border-[#111] bg-black p-4 font-['JetBrains_Mono',ui-monospace,SFMono-Regular,Menlo,monospace] text-[11px] tracking-[0.1em] text-[#7a7a7a] uppercase sm:p-6",
        className,
      )}
    >
      {tag !== "" && (
        <span
          data-slot="dot-matrix-presence-tag"
          className="absolute top-0 right-4 z-10 -translate-y-1/2 bg-[#111] px-1.5 py-0.5 text-[10px] text-[#777] sm:right-6"
        >
          {tag}
        </span>
      )}
      {readouts && (
        <div data-slot="dot-matrix-presence-readout" className="flex justify-between gap-3">
          <span className="max-sm:hidden">System: {name}</span>
          <span>
            Mode: <output className="text-[#a3a3a3]">{labels[state]}</output>
          </span>
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-1.5 animate-[pulse_1s_steps(2)_infinite] rounded-full motion-reduce:animate-none"
              style={{ backgroundColor: accent }}
            />
            Live
          </span>
        </div>
      )}
      <PresenceMatrix
        aria-label={`${name}, ${labels[state]}`}
        blink={blink}
        color={color}
        columns={columns}
        followPointer={followPointer}
        gazeReach={gazeReach}
        glow={glow}
        level={level}
        morphDuration={morphDuration}
        onPoke={onPoke}
        onReading={report}
        ringSize={ringSize}
        ringWeight={ringWeight}
        scanlines={scanlines}
        speed={speed}
        state={state}
        voiceGain={voiceGain}
      />
      {readouts && (
        <div
          data-slot="dot-matrix-presence-readout"
          aria-hidden="true"
          className="flex justify-between gap-3 tabular-nums"
        >
          <span>
            Gaze: <span ref={gazeRef}>15,12</span>
          </span>
          <span>
            Level: <span ref={levelRef}>0.00</span>
          </span>
          <span>
            Lit: <span ref={litRef}>000/000</span>
          </span>
        </div>
      )}
    </div>
  );
};
