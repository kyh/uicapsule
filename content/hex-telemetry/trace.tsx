"use client";

import { useMemo } from "react";
import type { KeyboardEvent, PointerEvent, Ref } from "react";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";

import type { Reading } from "./trainer";

interface TraceProps {
  /** Value at the bottom edge. */
  bottom: number;
  boxRef?: Ref<HTMLDivElement>;
  cursor: number | null;
  format: (value: number) => string;
  /** Step at the right edge once settled. */
  head: number;
  label: string;
  onGrab: (event: PointerEvent<HTMLElement>) => void;
  onScrub: (step: number) => void;
  onSteer: (event: KeyboardEvent<HTMLElement>) => void;
  pick: (reading: Reading) => number;
  /** Step at the right edge now. Fractions put the curve mid-scroll. */
  position: number;
  read: (step: number) => Reading | undefined;
  /** Value at the top edge. */
  top: number;
  window: number;
}

export const Trace = ({
  bottom,
  boxRef,
  cursor,
  format,
  head,
  label,
  onGrab,
  onScrub,
  onSteer,
  pick,
  position,
  read,
  top,
  window,
}: TraceProps) => {
  const base = Math.floor(position) - window + 1;
  const span = window - 1;

  const extent = read(base + window) === undefined ? span : window;

  const { line, shards } = useMemo(() => {
    const points: string[] = [];
    const starts: number[] = [];

    for (let offset = 0; offset <= extent; offset += 1) {
      const reading = read(base + offset);

      if (reading !== undefined) {
        points.push(`${offset} ${pick(reading).toFixed(4)}`);

        if (reading.flag === "NEW") {
          starts.push(offset);
        }
      }
    }

    return { line: `M ${points.join(" L ")}`, shards: starts };
  }, [base, extent, pick, read]);

  const drift = position - Math.floor(position);
  const from = read(Math.floor(position));
  const to = read(Math.ceil(position)) ?? from;
  const held = cursor === null ? undefined : read(cursor);

  const edge =
    from === undefined || to === undefined ? 0 : pick(from) + (pick(to) - pick(from)) * drift;

  const value = held === undefined ? edge : pick(held);
  const marker = cursor === null ? 100 : ((cursor - position + span) / span) * 100;
  const markerInView = marker >= -0.5 && marker <= 100.5;
  const spoken = held ?? from;

  return (
    <Slider.Root
      data-slot="hex-telemetry-trace"
      min={head - span}
      max={head}
      value={cursor ?? head}
      onKeyDownCapture={onSteer}
      onValueChange={onScrub}
      className="min-h-0 min-w-0"
    >
      <Slider.Control
        ref={boxRef}
        onPointerDown={onGrab}
        className="relative h-full min-h-[8em] cursor-ew-resize overflow-hidden border border-(--ht-line) bg-(--ht-ink)/1 select-none has-focus-visible:border-(--ht-ink)"
        style={{ touchAction: "pan-y" }}
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${span} 1`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <line
            x1={0}
            x2={span}
            y1={0.5}
            y2={0.5}
            stroke="var(--ht-line)"
            vectorEffect="non-scaling-stroke"
          />
          <g
            transform={`translate(${-drift} 1) scale(1 ${-1 / (top - bottom)}) translate(0 ${-bottom})`}
          >
            {shards.map((offset) => (
              <line
                key={base + offset}
                x1={offset}
                x2={offset}
                y1={bottom}
                y2={top}
                stroke="var(--ht-dim)"
                strokeDasharray="1 3"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path
              d={line}
              fill="none"
              stroke="var(--ht-ink)"
              strokeLinejoin="round"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
        <Slider.Track className="pointer-events-none absolute inset-0 size-full">
          <Slider.Thumb
            aria-label={`${label}, scrub through steps`}
            getAriaValueText={() =>
              spoken === undefined ? "" : `Step ${spoken.step}, ${format(pick(spoken))}`
            }
            className="size-0 opacity-0"
          />
        </Slider.Track>
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-(--ht-ink)/35",
            (cursor === null || !markerInView) && "opacity-0",
          )}
          style={{ left: `${marker}%` }}
        />
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute flex size-1.25 -translate-1/2 items-center justify-center rounded-full bg-(--ht-ink)",
            cursor === null
              ? "-ml-[3px]"
              : "size-[0.91em] border border-(--ht-ink) bg-(--ht-ground) after:size-0.5 after:rounded-full after:bg-(--ht-ink)",
            !markerInView && "opacity-0",
          )}
          style={{ left: `${marker}%`, top: `${((top - value) / (top - bottom)) * 100}%` }}
        />
        <div className="pointer-events-none absolute inset-x-[0.73em] top-[0.55em] flex justify-between text-[0.91em]">
          <span className="bg-(--ht-ground) text-(--ht-dim)">{label}</span>
          <span className="bg-(--ht-ground) text-(--ht-ink)">{format(value)}</span>
        </div>
      </Slider.Control>
    </Slider.Root>
  );
};
