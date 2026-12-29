export const DAY = 1440;

const HOUR = 60;
const TURN = Math.PI * 2;
const SYNODIC_DAYS = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14) / 60_000;
const SCAN_STEP = 10;
const SCAN_LIMIT = 18 * HOUR;
const REFINEMENTS = 12;

/** What the tide is worked out from. Heights are metres above chart datum. */
export interface TideStation {
  /** Degrees east; west is negative. Shifts local solar time, and the tide with it. */
  longitude: number;
  /** Mean sea level. */
  mean: number;
  /** Half range of the moon's twelve-hour pull, the M2 constituent. */
  moonPull: number;
  /** Half range of the sun's twelve-hour pull, the S2 constituent. */
  sunPull: number;
}

export interface TideTurn {
  at: number;
  height: number;
  kind: "high" | "low";
}

const fraction = (value: number) => value - Math.floor(value);

export const wrapDay = (minutes: number) => fraction(minutes / DAY) * DAY;

/** 0 is new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export const moonPhase = (minutes: number) => fraction((minutes - NEW_MOON) / DAY / SYNODIC_DAYS);

const sunHourAngle = (minutes: number, longitude: number) =>
  TURN * fraction((minutes + longitude * 4) / DAY - 0.5);

/** 0 when the moon is overhead, a quarter turn at moonset. */
export const moonHourAngle = (minutes: number, longitude: number) => {
  const angle = sunHourAngle(minutes, longitude) - TURN * moonPhase(minutes);

  return Math.atan2(Math.sin(angle), Math.cos(angle));
};

export const tideHeight = (minutes: number, { longitude, mean, moonPull, sunPull }: TideStation) =>
  mean +
  moonPull * Math.cos(2 * moonHourAngle(minutes, longitude)) +
  sunPull * Math.cos(2 * sunHourAngle(minutes, longitude));

/** Metres per hour, positive while the tide is coming in. */
export const tideRate = (minutes: number, station: TideStation) =>
  (tideHeight(minutes + 1, station) - tideHeight(minutes - 1, station)) * (HOUR / 2);

const refineTurn = (from: number, to: number, station: TideStation) => {
  const isRising = tideRate(from, station) > 0;
  let low = from;
  let high = to;

  for (let step = 0; step < REFINEMENTS; step += 1) {
    const middle = (low + high) / 2;

    if (tideRate(middle, station) > 0 === isRising) {
      low = middle;
    } else {
      high = middle;
    }
  }

  return high;
};

/** The next high and low water after a moment, soonest first. */
export const nextTurns = (minutes: number, station: TideStation) => {
  const turns: TideTurn[] = [];
  let from = minutes;
  let isRising = tideRate(from, station) > 0;

  while (turns.length < 2 && from < minutes + SCAN_LIMIT) {
    const to = from + SCAN_STEP;
    const isNowRising = tideRate(to, station) > 0;

    if (isNowRising !== isRising) {
      const at = refineTurn(from, to, station);
      turns.push({ at, height: tideHeight(at, station), kind: isRising ? "high" : "low" });
      isRising = isNowRising;
    }

    from = to;
  }

  return turns;
};

const PHASE_NAMES = [
  "New moon",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full moon",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
];

export const phaseName = (phase: number) =>
  PHASE_NAMES[Math.round(phase * PHASE_NAMES.length) % PHASE_NAMES.length] ?? "";

const pad = (value: number) => String(value).padStart(2, "0");

export const formatClock = (minutes: number) => {
  const total = Math.round(wrapDay(minutes)) % DAY;

  return `${pad(Math.floor(total / HOUR))}:${pad(total % HOUR)}`;
};

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export const formatDay = (minutes: number) => dayFormat.format(new Date(minutes * 60_000));

export const formatDegrees = (value: number, [positive, negative]: readonly [string, string]) =>
  `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
