import { wrapHour } from "./sky";

export const DAY_MINUTES = 1440;

const DETENT_HOURS = 0.7;
const CATCH_HOURS = 0.1;

/** Something that happens at a time of day; the dial clicks into it. */
export interface SpectrumEvent {
  label: string;
  /** Minutes after midnight. */
  minute: number;
}

export type ClockFormat = "12h" | "24h";

export const SPECTRUM_EVENTS: SpectrumEvent[] = [
  { label: "Deep Violet", minute: 0 },
  { label: "First Light", minute: 300 },
  { label: "Low Gold", minute: 420 },
  { label: "Spectrum Opens", minute: 540 },
  { label: "Clear Noon", minute: 720 },
  { label: "Long Blue", minute: 900 },
  { label: "Ember Hour", minute: 1080 },
  { label: "Afterglow", minute: 1200 },
  { label: "Spectrum Closes", minute: 1320 },
];

export const wrapMinute = (minute: number) => ((minute % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;

export const roundHour = (hour: number, step: number) =>
  (Math.round((hour * 60) / step) * step) / 60;

export const minuteAt = (hour: number, step: number) =>
  wrapMinute(Math.round((wrapHour(hour) * 60) / step) * step);

/** Signed hours from one time to another, the short way round. */
export const shortestTurn = (from: number, to: number) => wrapHour(to - from + 12) - 12;

export const formatTime = (minute: number, format: ClockFormat) => {
  const hour = Math.floor(minute / 60);
  const minutes = String(minute % 60).padStart(2, "0");

  return format === "24h"
    ? `${hour}:${minutes}`
    : `${hour % 12 || 12}:${minutes} ${hour < 12 ? "am" : "pm"}`;
};

export const eventAt = (events: SpectrumEvent[], minute: number) =>
  events.findLast((event) => event.minute <= minute) ?? events.at(-1);

export const eventAfter = (events: SpectrumEvent[], minute: number, direction: 1 | -1) =>
  direction === 1
    ? (events.find((event) => event.minute > minute) ?? events.at(0))
    : (events.findLast((event) => event.minute < minute) ?? events.at(-1));

export const nearestGap = (events: SpectrumEvent[], hour: number) =>
  events
    .map((event) => shortestTurn(hour, event.minute / 60))
    .toSorted((first, second) => Math.abs(first) - Math.abs(second))
    .at(0);

const warp = (events: SpectrumEvent[], hour: number, power: number) => {
  const gap = nearestGap(events, hour);

  if (gap === undefined || Math.abs(gap) >= DETENT_HOURS) {
    return hour;
  }

  const eased = DETENT_HOURS * (Math.abs(gap) / DETENT_HOURS) ** power;

  return hour + gap - Math.sign(gap) * eased;
};

/** Pulls a free hand position towards the nearest event, more so the closer it is. */
export const seat = (events: SpectrumEvent[], hour: number, strength: number) => {
  const seated = warp(events, hour, 1 + strength * 2);
  const gap = nearestGap(events, seated);

  return strength > 0 && gap !== undefined && Math.abs(gap) < CATCH_HOURS ? seated + gap : seated;
};

/** The hand position that {@link seat} would turn into this hour. */
export const unseat = (events: SpectrumEvent[], hour: number, strength: number) =>
  warp(events, hour, 1 / (1 + strength * 2));

/** Where the dial comes to rest: an event if one is close, else the nearest step. */
export const restingHour = (
  events: SpectrumEvent[],
  hour: number,
  { detents, step }: { detents: number; step: number },
) => {
  const gap = nearestGap(events, hour);

  return detents > 0 && gap !== undefined && Math.abs(gap) < DETENT_HOURS * (0.4 + detents)
    ? hour + gap
    : roundHour(hour, step);
};
