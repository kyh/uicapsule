export const HEADS = 8;
export const DMX_MAX = 255;

/** Everything a scene remembers. Levels and gels run 0 to 1, one per head. */
export interface Look {
  /** How far the heads swing around their mark, 0 to 1. */
  fx: number;
  gels: readonly number[];
  /** House lights, 1 is a bright room and 0 a dark one. */
  house: number;
  /** Heads held at full whatever their fader says. */
  latches: readonly boolean[];
  levels: readonly number[];
  /** Aim of the whole rig, 0.5 is straight ahead. */
  pan: number;
  /** Speed of the swing, 0 stands still. */
  rate: number;
  tilt: number;
  /** Beam width, 0 is a pin and 1 a flood. */
  zoom: number;
}

export interface Scene {
  look: Look;
  name: string;
}

const none = Array.from({ length: HEADS }, () => false);

export const darkLook: Look = {
  fx: 0,
  gels: none.map(() => 0),
  house: 1,
  latches: none,
  levels: none.map(() => 0),
  pan: 0.5,
  rate: 0,
  tilt: 0.5,
  zoom: 0.5,
};

const gelString = [
  [255, 246, 226],
  [246, 184, 72],
  [240, 90, 34],
  [224, 38, 82],
  [142, 70, 240],
  [40, 92, 226],
  [28, 178, 222],
  [46, 194, 118],
] as const;

export const GEL_GRADIENT = `linear-gradient(to top, ${gelString
  .map((rgb) => `rgb(${rgb.join(" ")})`)
  .join(", ")})`;

/** Colour at a point along the gel string, as red, green and blue from 0 to 1. */
export const gelAt = (value: number) => {
  const place = Math.min(Math.max(value, 0), 1) * (gelString.length - 1);
  const index = Math.min(Math.floor(place), gelString.length - 2);
  const mix = place - index;
  const from = gelString[index] ?? gelString[0];
  const to = gelString[index + 1] ?? from;

  return [
    (from[0] + (to[0] - from[0]) * mix) / 255,
    (from[1] + (to[1] - from[1]) * mix) / 255,
    (from[2] + (to[2] - from[2]) * mix) / 255,
  ] as const;
};

export const gelCss = (value: number) =>
  `rgb(${gelAt(value)
    .map((channel) => Math.round(channel * DMX_MAX))
    .join(" ")})`;

export const defaultScenes: readonly Scene[] = [
  {
    look: {
      fx: 0.3,
      gels: [0.71, 0.71, 0.15, 0.15, 0.29, 0.29, 0.15, 0.29],
      house: 1,
      latches: none.map((_, index) => index === HEADS - 1),
      levels: [0.86, 0.64, 1, 0.14, 0.29, 0, 0.79, 1],
      pan: 0.5,
      rate: 0.3,
      tilt: 0.5,
      zoom: 0.5,
    },
    name: "Doors",
  },
  {
    look: {
      fx: 0.18,
      gels: [0.29, 0.22, 0.15, 0.36, 0.36, 0.15, 0.22, 0.29],
      house: 0.22,
      latches: none,
      levels: [1, 0.8, 0.6, 0.9, 0.9, 0.6, 0.8, 1],
      pan: 0.5,
      rate: 0.16,
      tilt: 0.38,
      zoom: 0.82,
    },
    name: "Dusk",
  },
  {
    look: {
      fx: 0.72,
      gels: [0.74, 0.86, 0.74, 0.86, 0.74, 0.86, 0.74, 0.86],
      house: 0,
      latches: none,
      levels: [0.7, 1, 0.7, 1, 0.7, 1, 0.7, 1],
      pan: 0.5,
      rate: 0.42,
      tilt: 0.56,
      zoom: 0.46,
    },
    name: "Tide",
  },
  {
    look: {
      fx: 1,
      gels: [0.43, 0, 0.57, 0.43, 0.43, 0.57, 0, 0.43],
      house: 0.02,
      latches: none.map((_, index) => index === 1 || index === 6),
      levels: [1, 0.5, 0.9, 1, 1, 0.9, 0.5, 1],
      pan: 0.5,
      rate: 0.86,
      tilt: 0.7,
      zoom: 0.16,
    },
    name: "Strike",
  },
];
