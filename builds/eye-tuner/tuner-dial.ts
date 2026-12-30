export interface TunerStation {
  /** Written small under the eye once the station is in, e.g. "NUTS". */
  gloss: string;
  frequency: number;
  reading: string;
  /** The word the static settles into; four glyphs at most fit over the eye. */
  word: string;
}

interface Point {
  x: number;
  y: number;
}

export interface Signal {
  station: TunerStation | null;
  /** 0 in the static between stations, 1 right on one. */
  strength: number;
}

export const CENTRE = { x: 200, y: 250 } as const;
export const RADIUS = { inner: 110, middle: 130, outer: 150 } as const;

const FIRST = -156;
const LAST = -24;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const smooth = (amount: number) => {
  const t = clamp(amount, 0, 1);

  return t * t * (3 - 2 * t);
};

export const angleFor = (frequency: number, min: number, max: number) =>
  mix(FIRST, LAST, (frequency - min) / (max - min));

export const frequencyFor = (degrees: number, min: number, max: number) => {
  const turned = degrees > 90 ? degrees - 360 : degrees;

  return mix(min, max, (clamp(turned, FIRST, LAST) - FIRST) / (LAST - FIRST));
};

export const onArch = (degrees: number, radius: number, middle: Point = CENTRE) => {
  const radians = (degrees * Math.PI) / 180;

  return { x: middle.x + Math.cos(radians) * radius, y: middle.y + Math.sin(radians) * radius };
};

export const signalAt = (frequency: number, stations: readonly TunerStation[], capture: number) => {
  let station: TunerStation | null = null;
  let nearest = Number.POSITIVE_INFINITY;

  for (const candidate of stations) {
    const distance = Math.abs(candidate.frequency - frequency);

    if (distance < nearest) {
      nearest = distance;
      station = candidate;
    }
  }

  return { station, strength: smooth(1 - nearest / capture) };
};

/** The last bit of a turn is done by the dial: close to a station it rests on it. */
export const settleOn = (frequency: number, stations: readonly TunerStation[], detent: number) => {
  const station = stations.find((one) => Math.abs(one.frequency - frequency) < detent);

  return station?.frequency ?? Math.round(frequency * 10) / 10;
};

const POINTS = 132;

/** The sound in the tube: hiss between stations, a clean tone on one, loudest at the needle. */
export const wavePath = (seconds: number, strength: number, needle: number, height: number) =>
  Array.from({ length: POINTS + 1 }, (_, index) => {
    const degrees = mix(-172, -8, index / POINTS);

    const hiss =
      Math.sin(index * 2.9 + seconds * 31) * 0.5 +
      Math.sin(index * 5.3 - seconds * 23) * 0.35 +
      Math.sin(index * 1.3 + seconds * 17) * 0.4;

    const tone = Math.sin(index * 0.55 - seconds * 9);
    const near = Math.exp(-(((degrees - needle) / 34) ** 2));
    const ends = smooth(Math.min(index, POINTS - index) / 12);
    const level = mix(hiss * mix(0.28, 0.9, near), tone * mix(0.35, 1, near), strength);
    const { x, y } = onArch(degrees, RADIUS.middle + level * ends * height);

    return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");
