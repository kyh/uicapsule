export type Landform = "canyon" | "shield" | "plain" | "crater" | "basin";

export interface LandingSite {
  id: string;
  name: string;
  /** Degrees north. */
  latitude: number;
  /** Degrees east, 0–360. */
  longitude: number;
  /** Kilometres above or below the Martian datum. */
  elevation: number;
  base: string;
  crew: number;
  landform: Landform;
  /** Angular radius of its mark on the globe, in degrees. */
  extent: number;
  /** Ten ridge points for the ground, as percentages of its box from the top left. */
  ridge: readonly (readonly [number, number])[];
}

export const LANDING_SITES: LandingSite[] = [
  {
    base: "Alpha",
    crew: 100,
    elevation: -5,
    extent: 26,
    id: "valles-marineris",
    landform: "canyon",
    latitude: -13.9,
    longitude: 301,
    name: "Valles Marineris",
    ridge: [
      [0, 0],
      [15, 10],
      [25, 5],
      [40, 25],
      [35, 50],
      [50, 60],
      [60, 45],
      [75, 55],
      [85, 30],
      [100, 40],
    ],
  },
  {
    base: "Bravo",
    crew: 24,
    elevation: 21.2,
    extent: 13,
    id: "olympus-mons",
    landform: "shield",
    latitude: 18.7,
    longitude: 226.2,
    name: "Olympus Mons",
    ridge: [
      [0, 62],
      [12, 55],
      [27, 41],
      [39, 22],
      [45, 9],
      [50, 13],
      [55, 8],
      [64, 25],
      [80, 46],
      [100, 58],
    ],
  },
  {
    base: "Cairn",
    crew: 60,
    elevation: -1.4,
    extent: 9,
    id: "meridiani-planum",
    landform: "plain",
    latitude: -1.9,
    longitude: 354.5,
    name: "Meridiani Planum",
    ridge: [
      [0, 40],
      [15, 35],
      [25, 42],
      [40, 37],
      [46, 46],
      [56, 44],
      [64, 34],
      [75, 41],
      [85, 36],
      [100, 44],
    ],
  },
  {
    base: "Delta",
    crew: 80,
    elevation: -2.6,
    extent: 7,
    id: "jezero-crater",
    landform: "crater",
    latitude: 18.4,
    longitude: 77.5,
    name: "Jezero Crater",
    ridge: [
      [0, 30],
      [13, 21],
      [19, 7],
      [26, 40],
      [38, 58],
      [52, 61],
      [64, 56],
      [73, 36],
      [79, 9],
      [100, 26],
    ],
  },
  {
    base: "Echo",
    crew: 140,
    elevation: -7.2,
    extent: 19,
    id: "hellas-planitia",
    landform: "basin",
    latitude: -42.4,
    longitude: 70.5,
    name: "Hellas Planitia",
    ridge: [
      [0, 4],
      [13, 7],
      [23, 28],
      [34, 56],
      [46, 68],
      [58, 69],
      [70, 58],
      [80, 30],
      [90, 9],
      [100, 5],
    ],
  },
  {
    base: "Fathom",
    crew: 45,
    elevation: -4.5,
    extent: 8,
    id: "gale-crater",
    landform: "crater",
    latitude: -5.4,
    longitude: 137.8,
    name: "Gale Crater",
    ridge: [
      [0, 24],
      [10, 12],
      [18, 48],
      [32, 60],
      [44, 30],
      [50, 10],
      [58, 36],
      [68, 60],
      [82, 42],
      [100, 14],
    ],
  },
  {
    base: "Gantry",
    crew: 32,
    elevation: 14.1,
    extent: 9,
    id: "elysium-mons",
    landform: "shield",
    latitude: 25,
    longitude: 147.2,
    name: "Elysium Mons",
    ridge: [
      [0, 66],
      [16, 60],
      [32, 48],
      [46, 25],
      [54, 12],
      [60, 15],
      [68, 34],
      [80, 52],
      [90, 60],
      [100, 62],
    ],
  },
  {
    base: "Harbor",
    crew: 72,
    elevation: -3.6,
    extent: 9,
    id: "chryse-planitia",
    landform: "plain",
    latitude: 22.5,
    longitude: 312,
    name: "Chryse Planitia",
    ridge: [
      [0, 28],
      [12, 34],
      [24, 52],
      [36, 55],
      [42, 38],
      [52, 36],
      [58, 54],
      [74, 57],
      [86, 38],
      [100, 30],
    ],
  },
];

const SURFACE_PRESSURE = 6.1;
const SCALE_HEIGHT = 11.1;

/** Mean surface pressure in millibars, from elevation. */
export const pressureAt = (elevation: number) =>
  SURFACE_PRESSURE * Math.exp(-elevation / SCALE_HEIGHT);

export const formatElevation = (elevation: number) =>
  `${elevation < 0 ? "−" : "+"}${Math.abs(elevation).toFixed(1)} KM`;
