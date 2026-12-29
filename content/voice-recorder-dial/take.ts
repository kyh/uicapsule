export type RecorderStatus = "idle" | "recording" | "paused" | "stopped";

/** Loudness from 0 to 1 at a given second of the take. */
export type LevelSource = (seconds: number) => number;

export interface Take {
  samples: number[];
  seconds: number;
}

const SAMPLE_SECONDS = 0.05;
const TAU = Math.PI * 2;
const IDLE_WAVE = 0.18;
const ERASE_SHARE = 0.08;
const TRAIL_TICKS = 7;

const clampUnit = (value: number) => Math.min(1, Math.max(0, value));

const grain = (seed: number) => {
  const wave = Math.sin(seed * 127.1) * 43_758.545;

  return wave - Math.floor(wave);
};

/** A deterministic stand-in for a voice: phrases that swell and drop, with syllables on top. */
export const simulateLevel: LevelSource = (seconds) => {
  const phrase = Math.sin(seconds * 2.05 + 0.4) * Math.cos(seconds * 0.93 - 0.5);
  const drift = 0.22 * Math.sin(seconds * 0.61 + 1.3);
  const body = Math.max(0, phrase + drift);
  const syllable = 0.78 + 0.22 * Math.sin(seconds * 13.7);

  return clampUnit(body * syllable + (body > 0.04 ? grain(Math.floor(seconds * 20)) * 0.22 : 0));
};

export const extendTake = (take: Take, delta: number, levelAt: LevelSource) => {
  take.seconds += Math.max(0, delta);
  const wanted = Math.ceil(take.seconds / SAMPLE_SECONDS);

  while (take.samples.length < wanted) {
    take.samples.push(clampUnit(levelAt(take.samples.length * SAMPLE_SECONDS)));
  }
};

export const createTake = (seconds: number, levelAt: LevelSource) => {
  const take: Take = { samples: [], seconds: 0 };
  extendTake(take, seconds, levelAt);

  return take;
};

const loudnessBetween = (take: Take, from: number, to: number) => {
  const first = Math.max(0, Math.floor(from / SAMPLE_SECONDS));
  const last = Math.min(take.samples.length, Math.max(first + 1, Math.ceil(to / SAMPLE_SECONDS)));

  let peak = 0;
  let sum = 0;

  for (let index = first; index < last; index += 1) {
    const sample = take.samples[index] ?? 0;
    peak = Math.max(peak, sample);
    sum += sample;
  }

  return last > first ? (peak + sum / (last - first)) / 2 : 0;
};

interface TickQuery {
  index: number;
  /** Where the head sits, in degrees clockwise from the top. */
  turn: number;
  lapSeconds: number;
  level: number;
  now: number;
  status: RecorderStatus;
  take: Take;
  ticks: number;
}

const readFinishedTick = ({ index, take, ticks, turn }: TickQuery) => ({
  length: loudnessBetween(
    take,
    (index / ticks) * take.seconds,
    ((index + 1) / ticks) * take.seconds,
  ),
  lit: index <= (turn / 360) * ticks + 0.01 ? 1 : 0,
});

const readRollingTick = ({ index, lapSeconds, level, status, take, ticks }: TickQuery) => {
  const perTick = lapSeconds / ticks;
  const head = take.seconds / perTick;
  const newest = Math.floor(head);
  const age = (((newest - index) % ticks) + ticks) % ticks;
  const slot = newest - age;

  if (slot < 0) {
    return { length: 0, lit: 0 };
  }

  const eraser = Math.max(2, ticks * ERASE_SHARE);
  const kept = clampUnit((ticks - 1 - age) / eraser);
  const trail = level * Math.exp(-age / TRAIL_TICKS) * 0.45;
  const loudness = loudnessBetween(take, slot * perTick, (slot + 1) * perTick);

  return {
    length: Math.min(1, loudness + trail) * kept,
    lit: status === "paused" ? kept * 0.5 : kept,
  };
};

/** The length (0 to 1) and brightness (0 to 1) one tick is heading for. */
export const readTick = (query: TickQuery) => {
  if (query.status === "idle") {
    const wave = Math.sin((query.index / query.ticks) * TAU * 2 + query.now * 0.002);

    return { length: Math.max(0, wave) * IDLE_WAVE, lit: 0 };
  }

  return query.status === "stopped" ? readFinishedTick(query) : readRollingTick(query);
};

const pad = (value: number) => String(Math.floor(value)).padStart(2, "0");

export const formatTimecode = (seconds: number) =>
  [seconds / 3600, (seconds / 60) % 60, seconds % 60, (seconds * 100) % 100].map(pad).join(":");
