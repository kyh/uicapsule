import * as z from "zod/mini";

import {
  ANCHORS,
  isStructuredControl,
  mergeControlValues,
  padValue,
  motionValue,
} from "#/lib/preview-controls.ts";
import type { ControlValue, PreviewControl, PreviewControls } from "#/lib/preview-controls.ts";

type ControlOf<Type extends PreviewControl["type"]> = Extract<PreviewControl, { type: Type }>;

/** A `number` control descriptor. */
export type NumberControl = ControlOf<"number">;

type SelectControl = ControlOf<"select">;

interface Entry<Type extends PreviewControl["type"], Value extends ControlValue> {
  readonly control: ControlOf<Type>;
  readonly label: string;
  readonly name: string;
  readonly type: Type;
  readonly value: Value;
}

/** One control ready to render: its descriptor, label and current value, typed together. */
export type ControlEntry = {
  [Type in PreviewControl["type"]]: Entry<
    Type,
    Type extends "spring" | "easing"
      ? z.output<typeof motionValue>
      : Type extends "action"
        ? number
        : ControlOf<Type> extends { default: infer V extends ControlValue }
          ? V
          : number
  >;
}[PreviewControl["type"]];

const ACRONYM = /^[A-Z\d]{2,}$/u;
const HEX_DIGITS = /^(?:[\da-f]{3}|[\da-f]{6})$/iu;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const selectOptionsSchema = z.array(
  z.union([
    z.pipe(
      z.string(),
      z.transform((value) => ({ label: capitalize(value), value })),
    ),
    z.object({ label: z.string(), value: z.string() }),
  ]),
);

/** `rotationSpeed`, `rotation_speed` or `rotation-speed` → `Rotation speed`; acronyms keep their case. */
export const humanizeName = (name: string) => {
  const words = name
    .replaceAll(/(?<before>[a-z\d])(?<after>[A-Z])/gu, "$<before> $<after>")
    .replaceAll(/(?<acronym>[A-Z]+)(?<word>[A-Z][a-z])/gu, "$<acronym> $<word>")
    .split(/[\s_-]+/u)
    .filter((word) => word !== "")
    .map((word) => (ACRONYM.test(word) ? word : word.toLowerCase()));

  return capitalize(words.join(" "));
};

/** The label a control shows: its declared `label`, else its prop name humanized. */
export const controlLabel = (name: string, control: PreviewControl) =>
  control.label ?? humanizeName(name);

/**
 * A number control's slider step: the declared one, else two orders of magnitude below its
 * range, rounded up to whole numbers when the bounds and default are all integers and the range
 * spans at least ten (a count, an angle, a pixel size).
 */
export const numberStep = (control: NumberControl) => {
  if (control.step !== undefined) {
    return control.step;
  }

  const range = control.max - control.min;

  if (range <= 0) {
    return 1;
  }

  const step = 10 ** (Math.floor(Math.log10(range)) - 2);
  const integral = [control.min, control.max, control.default].every(Number.isInteger);

  return integral && range >= 10 ? Math.max(1, step) : step;
};

/**
 * A number control's PageUp/PageDown and Shift+Arrow jump: the whole number of steps closest to a
 * tenth of its range, never less than one step. Base UI's default is 10 value units, which is the
 * whole range of most controls.
 */
export const numberLargeStep = (control: NumberControl) => {
  const step = numberStep(control);
  const steps = Math.max(1, Math.round((control.max - control.min) / 10 / step));

  return Number((steps * step).toFixed(stepDecimals(step)));
};

/** How many fraction digits a value snapped to `step` needs. */
export const stepDecimals = (step: number) => {
  const [mantissa = "", exponent = "0"] = step.toExponential().split("e");
  const [, fraction = ""] = mantissa.split(".");

  return Math.max(0, fraction.length - Number(exponent));
};

/** A number control's value as it reads: fixed to its step's precision, never grouped. */
export const formatNumber = (value: number, control: NumberControl) =>
  value.toFixed(stepDecimals(numberStep(control)));

const clampNumber = (value: number, control: NumberControl) =>
  Math.min(control.max, Math.max(control.min, value));

/**
 * `value` clamped to the control's range and snapped to its step grid, counted from `min`. `max`
 * stays reachable when the grid does not land on it: it wins whenever it is the nearer stop.
 */
export const snapNumber = (value: number, control: NumberControl) => {
  const clamped = clampNumber(value, control);

  if (clamped === control.min || clamped === control.max) {
    return clamped;
  }

  const step = numberStep(control);

  const snapped = clampNumber(
    Number((control.min + Math.round((clamped - control.min) / step) * step).toPrecision(14)),
    control,
  );

  return control.max - clamped < Math.abs(snapped - clamped) ? control.max : snapped;
};

/** Where `value` sits along the control's range, 0 at `min` and 1 at `max`. */
export const numberRatio = (value: number, control: NumberControl) => {
  const range = control.max - control.min;

  return range > 0 ? Math.min(1, Math.max(0, (value - control.min) / range)) : 0;
};

/** The value a drag lands on at `ratio` of the track: the nearest step. */
export const draggedNumber = (ratio: number, control: NumberControl) =>
  snapNumber(control.min + ratio * (control.max - control.min), control);

const DECILE_PULL = 1 / 32;

/**
 * The value a click lands on at `ratio` of the track. A control with ten steps or fewer snaps to
 * the nearest step; a finer one snaps to a tenth of its range when the click is within 1/32 of
 * it, so a click hits round values a drag would have to hunt for.
 */
export const clickedNumber = (ratio: number, control: NumberControl) => {
  if (control.max - control.min <= numberStep(control) * 10) {
    return draggedNumber(ratio, control);
  }

  const decile = Math.round(ratio * 10) / 10;

  return draggedNumber(Math.abs(ratio - decile) <= DECILE_PULL ? decile : ratio, control);
};

/**
 * Where the track's hash marks sit, as ratios: on values the control can hold, every step when
 * there are ten steps or fewer, otherwise every few steps so at most nine marks show.
 */
export const hashmarkRatios = (control: NumberControl) => {
  const range = control.max - control.min;

  if (range <= 0) {
    return [];
  }

  const steps = range / numberStep(control);
  const stride = Math.max(1, Math.ceil(steps / 10 - 1e-9));
  const count = Math.ceil(steps / stride - 1e-9) - 1;
  const gap = stride / steps;

  return Array.from({ length: count }, (_, index) => Number(((index + 1) * gap).toPrecision(14)));
};

const KEY_DIRECTIONS = new Map([
  ["ArrowDown", -1],
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
  ["ArrowUp", 1],
  ["PageDown", -1],
  ["PageUp", 1],
]);

/**
 * The value a key moves a number control to, or null for a key that does not move it.
 * Arrows move one step; PageUp/PageDown, or an arrow with Shift, move `numberLargeStep`. A move
 * lands on the step grid, so an off-grid value first moves to the grid line it was heading for.
 */
export const keyedNumber = (key: string, shift: boolean, value: number, control: NumberControl) => {
  if (key === "Home") {
    return control.min;
  }

  if (key === "End") {
    return control.max;
  }

  const direction = KEY_DIRECTIONS.get(key);

  if (direction === undefined) {
    return null;
  }

  const step = numberStep(control);
  const large = key.startsWith("Page") || shift;
  const steps = large ? Math.round(numberLargeStep(control) / step) : 1;
  const position = (value - control.min) / step;

  const next =
    direction > 0 ? Math.floor(position + 1e-9) + steps : Math.ceil(position - 1e-9) - steps;

  return clampNumber(Number((control.min + next * step).toPrecision(14)), control);
};

/** A typed number clamped and snapped to the control; null when it is not a number. */
export const parseNumberInput = (input: string, control: NumberControl) => {
  const trimmed = input.trim();
  const parsed = trimmed === "" ? Number.NaN : Number(trimmed);

  return Number.isFinite(parsed) ? snapNumber(parsed, control) : null;
};

const STRETCH_DEAD_ZONE = 32;
const STRETCH_REACH = 200;
const STRETCH_MAX = 8;

/**
 * How far, in pixels, a slider's track stretches toward a pointer dragged `overshoot` pixels past
 * its end (negative past the start): nothing for the first 32px, then easing out to 8px.
 */
export const rubberStretch = (overshoot: number) => {
  const reach = Math.max(0, Math.abs(overshoot) - STRETCH_DEAD_ZONE) / STRETCH_REACH;

  return Math.sign(overshoot) * STRETCH_MAX * Math.sqrt(Math.min(reach, 1));
};

const HANDLE_INSET = 5;
const HANDLE_TRAIL = 9;
const HANDLE_WIDTH = 3;
const HANDLE_CLEARANCE = 8;

const handleOffset = (ratio: number, width: number) =>
  Math.max(HANDLE_INSET, ratio * width - HANDLE_TRAIL);

/**
 * Whether the slider handle at `ratio` would sit over (or within 8px of) the label ending at
 * `labelEnd` or the value starting at `valueStart`, all in px along a `width`px track.
 */
export const handleCrowdsText = (
  ratio: number,
  track: { readonly labelEnd: number; readonly valueStart: number; readonly width: number },
) => {
  const offset = handleOffset(ratio, track.width);

  return (
    offset < track.labelEnd + HANDLE_CLEARANCE ||
    offset + HANDLE_WIDTH > track.valueStart - HANDLE_CLEARANCE
  );
};

/** Typed hex → `#rgb` / `#rrggbb` in lowercase, with or without the `#`; null if it is not one. */
export const parseHexInput = (input: string) => {
  const digits = input.trim().replace(/^#/u, "");

  return HEX_DIGITS.test(digits) ? `#${digits.toLowerCase()}` : null;
};

/** Expand shorthand hex colors and preserve any alpha channel. */
export const fullHex = (hex: string) => {
  const digits = hex.replace(/^#/u, "").toLowerCase();

  return `#${digits.length === 3 ? digits.replaceAll(/[\da-f]/gu, "$&$&") : digits}`;
};

/** A select control's options as `{ value, label }`, a bare string being both. */
export const selectOptions = (control: SelectControl) =>
  selectOptionsSchema.safeParse(control.options).data ?? [];

const SEGMENT_MAX_OPTIONS = 3;
const CHARACTER_PX = 7;
const SEGMENT_PADDING_PX = 16;
const SEGMENTED_CHROME_PX = 4;

/**
 * Whether a select's options sit side by side as a segmented control, not in a dropdown: at
 * most three, and equal-width segments fit a `width`px control column without any option
 * truncating, estimating 7px per character of the panel's 13px text.
 */
export const fitsSegmented = (options: readonly { readonly label: string }[], width: number) => {
  const widest = Math.max(0, ...options.map((option) => option.label.length));
  const segments = options.length * (widest * CHARACTER_PX + SEGMENT_PADDING_PX);

  return options.length <= SEGMENT_MAX_OPTIONS && segments + SEGMENTED_CHROME_PX <= width;
};

type Position = (typeof ANCHORS)[number];

const directions = new Map<string, readonly [number, number]>([
  ["ArrowUp", [0, -1]],
  ["ArrowDown", [0, 1]],
  ["ArrowLeft", [-1, 0]],
  ["ArrowRight", [1, 0]],
] as const);

/** Prefer a straight move across the grid, then the closest available diagonal. */
export const nextAnchor = (
  position: Position,
  key: string,
  options: readonly Position[] = ANCHORS,
) => {
  const direction = directions.get(key);

  if (!direction) {
    return null;
  }

  const [dx, dy] = direction;
  const origin = ANCHORS.indexOf(position);
  let best = position;
  let distance = Infinity;

  for (const candidate of options) {
    const index = ANCHORS.indexOf(candidate);
    const x = (index % 3) - (origin % 3);
    const y = Math.floor(index / 3) - Math.floor(origin / 3);
    const along = dx * x + dy * y;
    const score = along + 3 * Math.abs(dx * y - dy * x);

    if (along > 0 && score < distance) {
      best = candidate;
      distance = score;
    }
  }

  return best;
};

const anchorValue = z.enum(ANCHORS);
const pairValue = z.tuple([z.number(), z.number()]);
const vectorValue = z.array(z.number());
const numericValue = z.number();
const textValue = z.string();
const booleanValue = z.boolean();

const makeEntry = <
  T extends PreviewControl["type"],
  C extends PreviewControl,
  V extends ControlValue,
>(
  name: string,
  control: C,
  type: T,
  value: V,
) => ({
  label: controlLabel(name, control),
  name,
  control,
  type,
  value,
});

const structuredEntry = (
  name: string,
  control: ControlOf<"pad" | "spring" | "easing">,
  value: ControlValue | undefined,
) => {
  switch (control.type) {
    case "pad": {
      return makeEntry(name, control, control.type, padValue.parse(value));
    }

    case "spring": {
      return makeEntry(name, control, control.type, motionValue.parse(value));
    }

    case "easing": {
      return makeEntry(name, control, control.type, motionValue.parse(value));
    }

    default: {
      return control satisfies never;
    }
  }
};

/** Values are validated with the same rules as the preview frame. */
export const controlEntries = (
  controls: PreviewControls,
  values: Readonly<Record<string, ControlValue>>,
) => {
  const valid = mergeControlValues(controls, {}, values);

  return Object.entries(controls).map<ControlEntry>(([name, control]) => {
    const value = valid[control.type === "monitor" ? control.source : name];

    if (isStructuredControl(control)) {
      return structuredEntry(name, control, value);
    }

    switch (control.type) {
      case "image": {
        return makeEntry(name, control, control.type, textValue.parse(value));
      }

      case "action": {
        return makeEntry(name, control, control.type, numericValue.parse(value));
      }

      case "number": {
        return makeEntry(name, control, control.type, numericValue.parse(value));
      }

      case "angle": {
        return makeEntry(name, control, control.type, numericValue.parse(value));
      }

      case "seed": {
        return makeEntry(name, control, control.type, numericValue.parse(value));
      }

      case "stepper": {
        return makeEntry(name, control, control.type, numericValue.parse(value));
      }

      case "progress": {
        return makeEntry(name, control, control.type, numericValue.parse(value));
      }

      case "monitor": {
        return makeEntry(name, control, control.type, numericValue.parse(value));
      }

      case "text": {
        return makeEntry(name, control, control.type, textValue.parse(value));
      }

      case "gradient": {
        return makeEntry(name, control, control.type, textValue.parse(value));
      }

      case "color": {
        return makeEntry(name, control, control.type, textValue.parse(value));
      }

      case "path": {
        return makeEntry(name, control, control.type, textValue.parse(value));
      }

      case "select": {
        return makeEntry(name, control, control.type, textValue.parse(value));
      }

      case "anchor": {
        return makeEntry(name, control, control.type, anchorValue.parse(value));
      }

      case "boolean": {
        return makeEntry(name, control, control.type, booleanValue.parse(value));
      }

      case "range": {
        return makeEntry(name, control, control.type, pairValue.parse(value));
      }

      case "vector": {
        return makeEntry(name, control, control.type, vectorValue.parse(value));
      }

      default: {
        return control satisfies never;
      }
    }
  });
};

/** A run of entries sharing one `group`; `name` is null for controls declared without one. */
export interface ControlGroup {
  readonly entries: readonly ControlEntry[];
  readonly name: string | null;
}

/**
 * Entries split into runs of the same `group`, in declaration order. `previewControlsSchema`
 * keeps each group contiguous, so every name heads exactly one run.
 */
export const groupEntries = (entries: readonly ControlEntry[], depth = 0) => {
  const groups: { entries: ControlEntry[]; name: string | null }[] = [];

  for (const entry of entries) {
    const name = entry.control.group?.split("/")[depth] ?? null;
    const last = groups.at(-1);

    if (last?.name === name) {
      last.entries.push(entry);
    } else {
      groups.push({ entries: [entry], name });
    }
  }

  return groups satisfies readonly ControlGroup[];
};

const holdsDefault = (entry: ControlEntry) => {
  if (entry.type === "monitor" || entry.type === "action") {
    return true;
  }

  if (entry.type === "spring" || entry.type === "easing" || entry.type === "pad") {
    return JSON.stringify(entry.value) === JSON.stringify(entry.control.default);
  }

  if (entry.type === "color") {
    return fullHex(entry.value) === fullHex(entry.control.default);
  }

  if (entry.type === "range" || entry.type === "vector") {
    return entry.value.every((v, index) => v === entry.control.default[index]);
  }

  return entry.value === entry.control.default;
};

/**
 * Whether every control shows its default: a missing or mistyped value counts as the default, as
 * its row shows it, and colors compare by the color they name, whatever their case or length.
 */
export const atDefaults = (entries: readonly ControlEntry[]) => entries.every(holdsDefault);
