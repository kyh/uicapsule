"use client";

import { useMemo } from "react";
import { Slider } from "@base-ui/react/slider";
import { cn } from "cn";

import { DAY, formatClock, tideHeight, wrapDay } from "./tide";
import type { TideStation } from "./tide";

const SAMPLES = 72;
const TOP = 3;
const BASE = 36;
const FLOOR = 31;
const HOURS = [0, 6, 12, 18, 24];

const lift = (height: number, mean: number) =>
  FLOOR - Math.min(1, Math.max(0, height / (mean * 2))) * (FLOOR - TOP);

interface DayCurveProps {
  now: number;
  station: TideStation;
  describe: (minutes: number) => string;
  onTravel: (minutes: number, isInstant: boolean) => void;
  onSettle: () => void;
  className?: string;
}

/** The day's tide as an engraved curve. It is also the slider that moves through that day. */
export const DayCurve = ({
  now,
  station,
  describe,
  onTravel,
  onSettle,
  className,
}: DayCurveProps) => {
  const midnight = Math.round(now - wrapDay(now));

  const line = useMemo(
    () =>
      Array.from({ length: SAMPLES + 1 }, (_, index) => {
        const height = tideHeight(midnight + (index / SAMPLES) * DAY, station);

        return `${index === 0 ? "M" : "L"}${((index / SAMPLES) * 100).toFixed(2)} ${lift(height, station.mean).toFixed(2)}`;
      }).join(""),
    [midnight, station],
  );

  return (
    <Slider.Root
      data-slot="tidal-shift-day"
      className={cn("block", className)}
      min={0}
      max={DAY - 5}
      step={5}
      largeStep={60}
      value={Math.min(DAY - 5, Math.round(now - midnight))}
      onValueChange={(value, details) => {
        onTravel(midnight + value, details.reason !== "track-press");
      }}
      onValueCommitted={onSettle}
      thumbAlignment="center"
    >
      <Slider.Control className="relative block h-9 w-full cursor-pointer touch-pan-y select-none">
        <Slider.Track className="size-full">
          <svg
            aria-hidden
            className="absolute inset-0 size-full overflow-visible"
            preserveAspectRatio="none"
            viewBox={`0 0 100 ${BASE}`}
            fill="none"
            stroke="currentColor"
          >
            <path
              d={`${line}L100 ${BASE}L0 ${BASE}Z`}
              fill="currentColor"
              stroke="none"
              opacity="0.1"
            />
            <path d={line} vectorEffect="non-scaling-stroke" />
            <path d={`M0 ${BASE - 0.5}H100`} vectorEffect="non-scaling-stroke" />
            {HOURS.map((hour) => (
              <path
                key={hour}
                d={`M${(hour / 24) * 100} ${BASE - 4}V${BASE}`}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <Slider.Thumb
            getAriaLabel={() => "Time of day"}
            getAriaValueText={(_, value) => `${formatClock(value)}, ${describe(midnight + value)}`}
            className="group h-full w-5 outline-0"
          >
            <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-current" />
            <span
              className="absolute left-1/2 size-2 -translate-1/2 bg-current outline-offset-2 outline-current group-hover:scale-125 group-has-focus-visible:outline-2"
              style={{ top: `${(lift(tideHeight(now, station), station.mean) / BASE) * 100}%` }}
            />
          </Slider.Thumb>
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
};
