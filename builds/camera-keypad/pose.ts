import type { MotionValue } from "motion/react";

export interface Pose {
  /** 0 is the nearest thing the lens can hold sharp, 1 is infinity. */
  focus: number;
  /** Degrees, positive to the right. */
  pan: number;
  /** Degrees, positive upwards. */
  tilt: number;
  /** Stops of magnification: 0 is 1×, 1 is 2×, 2 is 4×. */
  zoom: number;
}

export type Axis = keyof Pose;

export type LivePose = Record<Axis, MotionValue<number>>;

export const AXES = ["focus", "pan", "tilt", "zoom"] as const;

export const HOME: Pose = { focus: 0.5, pan: 0, tilt: 0, zoom: 0 };

export const LIMITS: Record<Axis, readonly [number, number]> = {
  focus: [0, 1],
  pan: [-30, 30],
  tilt: [-14, 14],
  zoom: [0, 2],
};

const GIVE: Record<Axis, number> = { focus: 0.04, pan: 2.2, tilt: 1.6, zoom: 0.1 };

export const KEY_MOVES = {
  down: { axis: "tilt", direction: -1, rate: 13, tap: 2.5 },
  focusFar: { axis: "focus", direction: 1, rate: 0.55, tap: 0.08 },
  focusNear: { axis: "focus", direction: -1, rate: 0.55, tap: 0.08 },
  left: { axis: "pan", direction: -1, rate: 20, tap: 3.5 },
  right: { axis: "pan", direction: 1, rate: 20, tap: 3.5 },
  up: { axis: "tilt", direction: 1, rate: 13, tap: 2.5 },
  zoomIn: { axis: "zoom", direction: 1, rate: 1.1, tap: 0.22 },
  zoomOut: { axis: "zoom", direction: -1, rate: 1.1, tap: 0.22 },
} as const;

export type MoveKey = keyof typeof KEY_MOVES;

export type KeyId = MoveKey | "center" | "save" | "snapshot";

export const isMoveKey = (key: KeyId): key is MoveKey => key in KEY_MOVES;

export const clampAxis = (axis: Axis, value: number) =>
  Math.min(LIMITS[axis][1], Math.max(LIMITS[axis][0], value));

/** Lets a held key lean a little past the end stop, further the harder it pushes. */
export const pushAxis = (axis: Axis, value: number) => {
  const settled = clampAxis(axis, value);
  const over = value - settled;
  const give = GIVE[axis];

  return settled + Math.sign(over) * give * (1 - Math.exp(-Math.abs(over) / give));
};

export const samePose = (a: Pose, b: Pose) =>
  AXES.every((axis) => Math.abs(a[axis] - b[axis]) < 0.01);

export const formatDegrees = (value: number) => {
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded === 0 ? "" : { "-1": "−", "1": "+" }[Math.sign(rounded)];

  return `${sign ?? ""}${Math.abs(rounded).toFixed(1)}°`;
};

export const formatZoom = (value: number) => `${(2 ** value).toFixed(1)}×`;

export const formatFocus = (value: number) => {
  const metres = 0.3 / Math.max(0.001, 1 - value) ** 3.4;

  if (metres > 99) {
    return "∞";
  }

  return `${metres.toFixed(metres < 10 ? 1 : 0)} m`;
};

export const describePose = ({ focus, pan, tilt, zoom }: Pose) =>
  `Pan ${formatDegrees(pan)}, tilt ${formatDegrees(tilt)}, zoom ${formatZoom(zoom)}, focus ${formatFocus(focus)}`;
