"use client";

import { useMemo } from "react";
import type { ComponentProps, CSSProperties } from "react";
import { Button } from "@base-ui/react/button";
import { motion, useTransform } from "motion/react";
import { cn } from "cn";

import { DayCurve } from "./day-curve";
import { PixelSea, seaLevel } from "./pixel-sea";
import type { PixelSeaSettings } from "./pixel-sea";
import {
  formatClock,
  formatDay,
  formatDegrees,
  moonPhase,
  nextTurns,
  phaseName,
  tideHeight,
  tideRate,
} from "./tide";
import type { TideStation, TideTurn } from "./tide";
import { useTideClock } from "./use-tide-clock";

const DOME = "M0 50Q40 -26 80 50Z";
const SLACK = 0.12;
const KNOTS_PER_RATE = 2.4;
const TICKER_PACE = 34;

const Reading = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col gap-1">
    <dt className="text-[length:calc(var(--spacing)*2.25)] leading-tight italic opacity-75">
      {label}
    </dt>
    <dd className="text-[length:calc(var(--spacing)*4.5)] leading-tight font-bold tabular-nums">
      {value}
    </dd>
  </div>
);

const Ticker = ({ text, isStill }: { text: string; isStill: boolean }) => (
  <div
    data-slot="tidal-shift-ticker"
    className="overflow-hidden border-t border-current pt-3 text-[length:calc(var(--spacing)*2.5)] leading-tight whitespace-nowrap"
  >
    <motion.div
      key={text}
      className="flex w-max"
      animate={isStill ? undefined : { x: ["0%", "-50%"] }}
      transition={{
        duration: Math.max(6, (text.length * 7) / TICKER_PACE),
        ease: "linear",
        repeat: Infinity,
      }}
    >
      <span className="min-w-[calc(var(--spacing)*83)] pr-5">{text}</span>
      <span aria-hidden className="min-w-[calc(var(--spacing)*83)] pr-5">
        {text}
      </span>
    </motion.div>
  </div>
);

const describeStream = (rate: number) => {
  if (Math.abs(rate) < SLACK) {
    return ["Slack", "water"] as const;
  }

  return rate > 0 ? (["Flood", "tide"] as const) : (["Ebb", "tide"] as const);
};

const TurnBadge = ({
  rate,
  turn,
  onSkip,
}: {
  rate: number;
  turn: TideTurn | undefined;
  onSkip: () => void;
}) => {
  const [first, second] = describeStream(rate);

  return (
    <Button
      data-slot="tidal-shift-badge"
      aria-label={`${first} ${second}. Skip to ${turn?.kind ?? "next"} water`}
      onClick={onSkip}
      className="group absolute top-5 right-5 flex h-12.5 w-20 -rotate-15 cursor-pointer items-end justify-center pb-1.5 text-center text-[length:calc(var(--spacing)*2.5)] leading-[1.1] text-(--tidal-shift-paper) italic outline-0 transition-transform duration-300 ease-out hover:scale-110 hover:rotate-0 focus-visible:scale-110 focus-visible:rotate-0 active:scale-95"
    >
      <svg
        aria-hidden
        viewBox="0 0 80 50"
        className="absolute inset-0 size-full overflow-visible"
        fill="var(--tidal-shift-ink)"
        strokeLinejoin="round"
      >
        <path
          d={DOME}
          className="opacity-0 group-focus-visible:opacity-100"
          stroke="var(--tidal-shift-paper)"
          strokeWidth="13"
        />
        <path
          d={DOME}
          className="opacity-0 group-focus-visible:opacity-100"
          stroke="var(--tidal-shift-ink)"
          strokeWidth="9"
        />
        <path d={DOME} stroke="var(--tidal-shift-paper)" strokeWidth="3" />
      </svg>
      <span className="relative">
        {first}
        <br />
        {second}
      </span>
    </Button>
  );
};

const DEFAULT_TITLE = ["Tidal", "Shift"] as const;

const DEFAULT_BULLETIN =
  "SEAS ARE RISING — DATA STREAM 04-B — MONITORING STATION ALPHA — NO ANOMALIES DETECTED —";

interface PlateStyle extends CSSProperties {
  "--tidal-shift-ink": string;
  "--tidal-shift-paper": string;
}

export interface TidalShiftProps extends PixelSeaSettings {
  /** Two lines of title. */
  title?: readonly [string, string];
  /** Line that runs along the foot of the plate. */
  bulletin?: string;
  /** Moment the table opens at, as an ISO 8601 string. */
  start?: string;
  /** Hours of tide per second while nobody is touching it; 0 holds it still. */
  speed?: number;
  /** Degrees north; south is negative. */
  latitude?: number;
  /** Degrees east; west is negative. Moves local solar time, and the tide with it. */
  longitude?: number;
  /** Half range of the moon's tide in metres. */
  moonPull?: number;
  /** Half range of the sun's tide in metres. Against the moon's, it makes springs and neaps. */
  sunPull?: number;
  /** Mean sea level in metres. */
  meanLevel?: number;
}

export const TidalShift = ({
  title = DEFAULT_TITLE,
  bulletin = DEFAULT_BULLETIN,
  start = "2026-03-31T18:30:00Z",
  speed = 1.1,
  latitude = 45.02,
  longitude = -12.34,
  moonPull = 1.7,
  sunPull = 0.6,
  meanLevel = 2.6,
  pixel,
  density,
  noise,
  wake,
  moonSize,
  grid,
  ink = "#180085",
  paper = "#f7f7f2",
  className,
  style,
  ...props
}: TidalShiftProps & Omit<ComponentProps<"section">, keyof TidalShiftProps>) => {
  const opening = Date.parse(start) / 60_000;

  const station = useMemo<TideStation>(
    () => ({ longitude, mean: meanLevel, moonPull, sunPull }),
    [longitude, meanLevel, moonPull, sunPull],
  );

  const { elapsed, goTo, hold, now, reduced, release, scrubBy, settle } = useTideClock({
    speed,
    start: opening,
  });

  const mark = useTransform(
    elapsed,
    (minutes) => `${seaLevel(tideHeight(opening + minutes, station), meanLevel) * 100}%`,
  );

  const height = tideHeight(now, station);
  const rate = tideRate(now, station);
  const turns = nextTurns(now + 5, station);
  const [turn] = turns;
  const high = turns.find(({ kind }) => kind === "high");
  const low = turns.find(({ kind }) => kind === "low");

  const describe = (minutes: number) =>
    `${tideHeight(minutes, station).toFixed(1)} metres and ${tideRate(minutes, station) > 0 ? "rising" : "falling"}`;

  const handleSkip = () => {
    if (turn) {
      goTo(turn.at, false);
      settle();
    }
  };

  const plate: PlateStyle = {
    ...style,
    "--tidal-shift-ink": ink,
    "--tidal-shift-paper": paper,
  };

  return (
    <section
      aria-label={title.join(" ")}
      {...props}
      data-slot="tidal-shift"
      className={cn(
        "@container w-95 max-w-full bg-(--tidal-shift-paper) font-['Times_New_Roman',Times,serif] text-(--tidal-shift-ink) shadow-[0_20px_50px_rgb(0_0_0/0.1)]",
        className,
      )}
      style={plate}
    >
      <div className="[--spacing:calc(100cqw/95)]">
        <div className="relative h-71 overflow-hidden border-b-2 border-current">
          <PixelSea
            elapsed={elapsed}
            start={opening}
            station={station}
            isStill={reduced}
            pixel={pixel}
            density={density}
            noise={noise}
            wake={wake}
            moonSize={moonSize}
            grid={grid}
            ink={ink}
            paper={paper}
            onHold={hold}
            onScrub={scrubBy}
            onRelease={release}
          />
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 h-0"
            style={{ top: mark }}
          >
            <span className="absolute bottom-0 left-0 bg-(--tidal-shift-paper) py-0.5 pr-1.5 pl-2 text-[length:calc(var(--spacing)*2.75)] leading-tight tabular-nums italic">
              {`${height.toFixed(1)} m`}
            </span>
          </motion.div>
          <TurnBadge rate={rate} turn={turn} onSkip={handleSkip} />
        </div>
        <div className="flex flex-col gap-3 p-6 pt-6">
          <div className="flex items-end justify-between">
            <h2 className="text-[length:calc(var(--spacing)*10.5)] leading-[0.9] tracking-[-0.024em]">
              {title[0]}
              <br />
              {title[1]}
            </h2>
            <div className="flex flex-col gap-1 pb-1 text-right text-[length:calc(var(--spacing)*2.5)] leading-tight tracking-[0.05em] tabular-nums uppercase">
              <span>{`Lat: ${formatDegrees(latitude, ["N", "S"])}`}</span>
              <span>{`Lon: ${formatDegrees(longitude, ["E", "W"])}`}</span>
              <span>{phaseName(moonPhase(now))}</span>
              <time dateTime={new Date(now * 60_000).toISOString()}>
                {`${formatDay(now)}, ${formatClock(now)}`}
              </time>
            </div>
          </div>
          <DayCurve
            now={now}
            station={station}
            describe={describe}
            onTravel={goTo}
            onSettle={settle}
          />
          <dl className="grid grid-cols-3 gap-4 pt-1">
            <Reading
              label={`Next high, ${high?.height.toFixed(1) ?? "0"} m`}
              value={high ? formatClock(high.at) : "--:--"}
            />
            <Reading
              label={`Next low, ${low?.height.toFixed(1) ?? "0"} m`}
              value={low ? formatClock(low.at) : "--:--"}
            />
            <Reading
              label="Current velocity"
              value={`${(Math.abs(rate) * KNOTS_PER_RATE).toFixed(1)} kn`}
            />
          </dl>
          <Ticker text={bulletin} isStill={reduced} />
        </div>
      </div>
    </section>
  );
};
