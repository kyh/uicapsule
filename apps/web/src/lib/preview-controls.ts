import * as z from "zod/mini";

const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{6})$/iu;

const RESERVED_PROP_NAMES = new Set([
  "key",
  "ref",
  ...Object.getOwnPropertyNames(Object.prototype),
]);

const label = z.optional(z.string());

const group = z.optional(
  z.string().check(z.refine((name) => name.split("/").every((part) => part.trim().length > 0))),
);

const hexColorSchema = z.string().check(z.regex(HEX_COLOR, "expected a #rgb or #rrggbb color"));

const selectOptionSchema = z.union([
  z.string(),
  z.strictObject({ label: z.string(), value: z.string() }),
]);

const optionValuesSchema = z.array(
  z.union([
    z.string(),
    z.pipe(
      z.object({ value: z.string() }),
      z.transform((option) => option.value),
    ),
  ]),
);

const optionValues = (options: readonly z.output<typeof selectOptionSchema>[]) =>
  optionValuesSchema.safeParse(options).data ?? [];

const numberControlSchema = z
  .strictObject({
    default: z.number(),
    group,
    label,
    max: z.number(),
    min: z.number(),
    step: z.optional(z.number().check(z.positive())),
    type: z.literal("number"),
  })
  .check(
    z.refine((control) => control.min <= control.default && control.default <= control.max, {
      message: "a number control needs min <= default <= max",
    }),
  );

const selectControlSchema = z
  .strictObject({
    default: z.string(),
    group,
    label,
    options: z.readonly(z.array(selectOptionSchema).check(z.minLength(1))),
    type: z.literal("select"),
  })
  .check(
    z.refine(
      (control) => {
        const values = optionValues(control.options);

        return new Set(values).size === values.length;
      },
      { message: "a select control's option values must be unique" },
    ),
    z.refine((control) => optionValues(control.options).includes(control.default), {
      message: "a select control's default must be one of its option values",
    }),
  );

export const ANCHORS = [
  "top left",
  "top",
  "top right",
  "left",
  "center",
  "right",
  "bottom left",
  "bottom",
  "bottom right",
] as const;

const anchor = z.enum(ANCHORS);

const bounds = {
  min: z.number(),
  max: z.number(),
  step: z.optional(z.number().check(z.positive())),
};

const integer = { default: z.int(), min: z.int(), max: z.int(), group, label };

const inBounds = (control: { min: number; max: number }, value: number) =>
  value >= control.min && value <= control.max;

const boundedDefault = (control: { default: number; min: number; max: number }) =>
  inBounds(control, control.default);

const range = z.readonly(
  z.tuple([z.number(), z.number()]).check(z.refine(([low, high]) => low <= high)),
);

const vector = z.readonly(z.array(z.number()).check(z.minLength(2), z.maxLength(4)));

const path = z.string().check(
  z.maxLength(2048),
  z.regex(/^M \d{1,3} \d{1,3}(?: C(?: \d{1,3}){6})+$/u),
  z.refine((value) => value.split(" ").every((v) => v === "M" || v === "C" || Number(v) <= 100)),
);

const gradient = z.string().check(
  z.regex(
    /^(?:linear-gradient\(\d{1,3}deg|radial-gradient\(circle|conic-gradient\(from \d{1,3}deg)(?:, #[\da-f]{6}(?:[\da-f]{2})? \d{1,3}%){2,8}\)$/iu,
  ),
  z.refine((value) => {
    const angle = Number(/(?<angle>\d+)deg/iu.exec(value)?.groups?.angle ?? 0);

    const stops = Array.from(value.matchAll(/(?<amount>\d+)%/gu), (match) =>
      Number(match.groups?.amount),
    );

    return angle <= 360 && stops.every((v, i) => v <= 100 && v >= (stops[i - 1] ?? 0));
  }),
);

const bounded = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const unit = bounded(0, 1);
const seconds = bounded(0.01, 10);
export const padValue = z.strictObject({ x: bounded(-1, 1), y: bounded(-1, 1) });

const springValue = z.union([
  z.strictObject({ visualDuration: seconds, bounce: bounded(0, 0.95) }),
  z.strictObject({ stiffness: bounded(1, 2000), damping: bounded(1, 150), mass: bounded(0.1, 10) }),
]);

const easingValue = z.strictObject({
  duration: seconds,
  ease: z.readonly(z.tuple([unit, bounded(-1, 2), unit, bounded(-1, 2)])),
});

const imageSource = z.string().check(z.regex(/^(?:https:\/\/|\/(?!\/))[^\s"\\]+$/u));

const imageOption = z.union([
  imageSource,
  z.strictObject({ label: z.string(), value: imageSource }),
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const imageUpload = z
  .string()
  .check(
    z.maxLength(4 * Math.ceil(MAX_IMAGE_BYTES / 3) + 32),
    z.regex(/^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-zA-Z0-9+/]+={0,2}$/u),
  );

export const motionValue = z.union([springValue, easingValue]);
const structuredValues = { pad: padValue, spring: motionValue, easing: motionValue };

const previewControlSchema = z.discriminatedUnion("type", [
  numberControlSchema,
  z.strictObject({
    type: z.literal("image"),
    group,
    label,
    default: z.union([z.literal(""), imageSource]),
    options: z.optional(z.readonly(z.array(imageOption))),
  }),
  z.strictObject({ type: z.literal("pad"), group, label, default: padValue }),
  z.strictObject({ type: z.literal("spring"), group, label, default: springValue }),
  z.strictObject({ type: z.literal("easing"), group, label, default: easingValue }),
  z.strictObject({ type: z.literal("action"), group, label, default: z.literal(0) }),
  z
    .strictObject({
      type: z.literal("anchor"),
      group,
      label,
      default: anchor,
      options: z.optional(z.readonly(z.array(anchor))),
    })
    .check(z.refine((c) => !c.options || c.options.includes(c.default))),
  z.strictObject({
    type: z.literal("angle"),
    group,
    label,
    default: z.number().check(z.gte(0), z.lte(360)),
  }),
  z
    .strictObject({
      type: z.literal("stepper"),
      ...integer,
      step: z.optional(z.int().check(z.positive())),
    })
    .check(z.refine(boundedDefault)),
  z.strictObject({ type: z.literal("seed"), ...integer }).check(z.refine(boundedDefault)),
  z
    .strictObject({ type: z.literal("range"), group, label, ...bounds, default: range })
    .check(z.refine((c) => c.default.every((v) => inBounds(c, v)))),
  z
    .strictObject({
      type: z.literal("vector"),
      group,
      label,
      ...bounds,
      default: vector,
      linked: z.optional(z.boolean()),
      labels: z.optional(z.readonly(z.array(z.string()))),
    })
    .check(
      z.refine(
        (c) =>
          c.default.every((v) => inBounds(c, v)) &&
          (!c.labels ||
            (c.labels.length === c.default.length && new Set(c.labels).size === c.labels.length)),
      ),
    ),
  z.strictObject({
    type: z.literal("progress"),
    group,
    label,
    default: z.number().check(z.gte(0), z.lte(1)),
    duration: z.number().check(z.positive()),
    loop: z.optional(z.boolean()),
  }),
  z.strictObject({ type: z.literal("monitor"), group, label, source: z.string() }),
  z.strictObject({ type: z.literal("path"), group, label, default: path }),
  z.strictObject({ type: z.literal("gradient"), group, label, default: gradient }),
  z.strictObject({ default: z.boolean(), group, label, type: z.literal("boolean") }),
  selectControlSchema,
  z.strictObject({ default: hexColorSchema, group, label, type: z.literal("color") }),
  z.strictObject({
    default: z.string(),
    group,
    label,
    placeholder: z.optional(z.string()),
    type: z.literal("text"),
  }),
]);

const groupsAllOrNone = (controls: readonly { readonly group?: string }[]) => {
  const grouped = controls.filter((control) => control.group !== undefined).length;

  return grouped === 0 || grouped === controls.length;
};

const groupsContiguous = (controls: readonly { readonly group?: string }[]) => {
  const lastIndex = new Map<string, number>();

  return controls.every(({ group: name }, index) => {
    const parts = name?.split("/") ?? [];

    return parts.every((_, depth) => {
      const folder = parts.slice(0, depth + 1).join("/");
      const previous = lastIndex.get(folder);
      lastIndex.set(folder, index);

      return previous === undefined || previous === index - 1;
    });
  });
};

/**
 * Every control a preview's `controls` export may declare, keyed by the `Preview` prop it
 * feeds. `key` and `ref` are refused because React would swallow them, and every
 * `Object.prototype` name (`constructor`, `toString`, `__proto__`, …) because a plain props
 * object already answers to it. Groups are all-or-none and contiguous, so the panel renders
 * them in declaration order with one header each.
 */
export const previewControlsSchema = z.readonly(
  z
    .record(
      z.string().check(
        z.refine((name) => !RESERVED_PROP_NAMES.has(name), {
          message: "key, ref and Object.prototype names cannot be control names",
        }),
      ),
      previewControlSchema,
    )
    .check(
      z.refine(
        (controls) =>
          Object.values(controls).every(
            (c) =>
              c.type !== "monitor" ||
              ["number", "stepper", "seed", "angle", "progress"].includes(
                controls[c.source]?.type ?? "",
              ),
          ),
        { message: "a monitor needs a numeric control source" },
      ),
      z.refine((controls) => groupsAllOrNone(Object.values(controls)), {
        message: "either every control declares a group or none does",
      }),
      z.refine((controls) => groupsContiguous(Object.values(controls)), {
        message: "each group must be declared as one contiguous run of controls",
      }),
    ),
);

/** One control descriptor. */
export type PreviewControl = z.output<typeof previewControlSchema>;

/** A preview's `controls` export: prop name → descriptor. Accepts an `as const` literal. */
export type PreviewControls = z.output<typeof previewControlsSchema>;

type StructuredValues = {
  [K in keyof typeof structuredValues]: z.output<(typeof structuredValues)[K]>;
};

/** Values use plain data so the frame can receive them through `postMessage`. */
export type ControlValue =
  | number
  | boolean
  | string
  | readonly number[]
  | StructuredValues[keyof StructuredValues];

/**
 * Control values as they arrive over `postMessage`: any value per key, so one bad value never
 * drops the rest. `mergeControlValues` validates each against its control.
 */
export const controlValuesPayloadSchema = z.record(z.string(), z.unknown());

/** Unvalidated control values, keyed by prop name. */
export type ControlValuesPayload = z.output<typeof controlValuesPayloadSchema>;

type SelectOptionValue<Option> = Option extends string
  ? Option
  : Option extends { readonly value: infer Value extends string }
    ? Value
    : never;

type NumericTuple<T> = { readonly [Index in keyof T]: number };

type ValueOfControl<Control> = Control extends {
  readonly type: infer K extends keyof StructuredValues;
}
  ? StructuredValues[K]
  : Control extends {
        readonly type: "range" | "vector";
        readonly default: infer Values;
      }
    ? NumericTuple<Values>
    : Control extends { readonly type: "anchor" }
      ? Control extends { readonly options: readonly (infer Position)[] }
        ? Position
        : (typeof ANCHORS)[number]
      : Control extends {
            readonly type: "number" | "stepper" | "angle" | "progress" | "seed" | "action";
          }
        ? number
        : Control extends { readonly type: "boolean" }
          ? boolean
          : Control extends { readonly type: "select"; readonly options: readonly (infer Option)[] }
            ? SelectOptionValue<Option>
            : string;

/** The props `Preview` receives for a `controls` export: one value per key, selects narrowed to their options. */
export type ControlValues<T extends PreviewControls> = {
  [Key in keyof T as T[Key] extends { type: "monitor" } ? never : Key]: ValueOfControl<T[Key]>;
};

type InheritedName =
  | "constructor"
  | "hasOwnProperty"
  | "isPrototypeOf"
  | "propertyIsEnumerable"
  | "toLocaleString"
  | "toString"
  | "valueOf";

type CheckedControl<Key, Control> = Key extends "key" | "ref" | InheritedName
  ? never
  : Control extends {
        readonly type: "select" | "anchor";
        readonly options: readonly (infer Option)[];
      }
    ? Omit<Control, "default"> & { readonly default: SelectOptionValue<Option> }
    : Control extends { readonly type: "color" }
      ? Omit<Control, "default"> & { readonly default: `#${string}` }
      : Control;

/**
 * The compile-time half of `previewControlsSchema` for an `as const` literal: a select's
 * default must be one of its options, a color's starts with `#`, and neither `key`/`ref` nor
 * an `Object.prototype` member is a control name.
 */
export type CheckedPreviewControls<T extends PreviewControls> = {
  readonly [Key in keyof T]: CheckedControl<Key, T[Key]>;
};

const editableControls = (controls: PreviewControls) =>
  Object.entries(controls).filter(
    (pair): pair is [string, Exclude<PreviewControl, { type: "monitor" }>] =>
      pair[1].type !== "monitor",
  );

/** Each control's declared default, keyed like the controls. */
export const defaultControlValues = (controls: PreviewControls) =>
  Object.fromEntries(
    editableControls(controls).map(([name, control]) => [name, control.default]),
  ) satisfies Record<string, ControlValue>;

type StructuredControl = Extract<PreviewControl, { type: keyof StructuredValues }>;

export const isStructuredControl = (control: PreviewControl): control is StructuredControl =>
  Object.hasOwn(structuredValues, control.type);

const valueSchema = (control: Exclude<PreviewControl, { type: "monitor" }>) => {
  if (isStructuredControl(control)) {
    return structuredValues[control.type];
  }

  switch (control.type) {
    case "action": {
      return z.int().check(z.nonnegative());
    }

    case "image": {
      const choices = new Set(["", control.default, ...optionValues(control.options ?? [])]);

      return z
        .string()
        .check(z.refine((value) => choices.has(value) || imageUpload.safeParse(value).success));
    }

    case "angle": {
      return z.number().check(z.gte(0), z.lte(360));
    }

    case "progress": {
      return z.number().check(z.gte(0), z.lte(1));
    }

    case "anchor": {
      return anchor.check(z.refine((v) => !control.options || control.options.includes(v)));
    }

    case "gradient": {
      return gradient;
    }

    case "path": {
      return path;
    }

    case "range": {
      return range.check(z.refine((v) => v.every((n) => inBounds(control, n))));
    }

    case "vector": {
      return vector.check(
        z.refine(
          (v) => v.length === control.default.length && v.every((n) => inBounds(control, n)),
        ),
      );
    }

    case "stepper":
    case "seed": {
      return z.int().check(z.gte(control.min), z.lte(control.max));
    }

    case "number": {
      return z.pipe(
        z.number(),
        z.transform((value) => Math.min(control.max, Math.max(control.min, value))),
      );
    }

    case "boolean": {
      return z.boolean();
    }

    case "select": {
      const values = new Set(optionValues(control.options));

      return z.string().check(z.refine((value) => values.has(value)));
    }

    case "color": {
      return hexColorSchema;
    }

    case "text": {
      return z.string();
    }

    default: {
      return z.never();
    }
  }
};

/**
 * `current` updated with every value in `incoming` its control accepts: numbers clamp to
 * `[min, max]`, selects must name an option, colors must be hex. Unknown keys and values of
 * the wrong type are ignored, so the result always holds exactly one value per control.
 */
export const mergeControlValues = (
  controls: PreviewControls,
  current: Readonly<Record<string, ControlValue>>,
  incoming: Readonly<ControlValuesPayload>,
) =>
  Object.fromEntries(
    editableControls(controls).map(([name, control]) => [
      name,
      (Object.hasOwn(incoming, name)
        ? valueSchema(control).safeParse(incoming[name]).data
        : undefined) ??
        (Object.hasOwn(current, name) ? current[name] : undefined) ??
        control.default,
    ]),
  ) satisfies Record<string, ControlValue>;
