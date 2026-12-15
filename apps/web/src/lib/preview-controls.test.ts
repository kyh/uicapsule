import assert from "node:assert/strict";
import { test } from "node:test";
import type { ComponentType } from "react";

import {
  defaultControlValues,
  mergeControlValues,
  previewControlsSchema,
} from "./preview-controls.ts";
import type { CheckedPreviewControls, ControlValues, PreviewControls } from "./preview-controls.ts";

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

const orbControls = {
  background: { default: "#0a0a0a", type: "color" },
  caption: { default: "", placeholder: "Overlay text", type: "text" },
  grain: { default: false, type: "boolean" },
  hue: { default: 0, label: "Hue rotation", max: 360, min: 0, step: 1, type: "number" },
  quality: {
    default: "high",
    options: ["low", { label: "High", value: "high" }],
    type: "select",
  },
  rotationSpeed: { default: 0.3, max: 2, min: 0, step: 0.05, type: "number" },
} as const;

interface OrbPreviewProps {
  background: string;
  caption: string;
  grain: boolean;
  hue: number;
  quality: "low" | "high";
  rotationSpeed: number;
}

const OrbPreview = (props: OrbPreviewProps) => (props.grain ? null : null);
const NeedsUnsuppliedProp = (props: { missing: string }) => props.missing;
const NarrowerSelect = (props: { quality: "low" }) => props.quality;

const sparseSelect = { size: { default: "xl", options: ["sm", "md"], type: "select" } } as const;
const namedColor = { tint: { default: "red", type: "color" } } as const;
const reservedName = { key: { default: 1, max: 2, min: 0, type: "number" } } as const;
const inheritedName = { constructor: { default: true, type: "boolean" } } as const;

test("an as-const controls literal types the props Preview receives", () => {
  const typed: PreviewControls = orbControls;
  const checked: CheckedPreviewControls<typeof orbControls> = orbControls;
  const preview: ComponentType<ControlValues<typeof orbControls>> = OrbPreview;

  const propsMatch: Equal<
    ControlValues<typeof orbControls>,
    {
      readonly background: string;
      readonly caption: string;
      readonly grain: boolean;
      readonly hue: number;
      readonly quality: "low" | "high";
      readonly rotationSpeed: number;
    }
  > = true;

  // @ts-expect-error a Preview that needs a prop no control supplies
  const needsMore: ComponentType<ControlValues<typeof orbControls>> = NeedsUnsuppliedProp;

  // @ts-expect-error a select's values are its options, not any string
  const narrower: ComponentType<ControlValues<typeof orbControls>> = NarrowerSelect;

  // @ts-expect-error a select default outside its options
  const badSelect: CheckedPreviewControls<typeof sparseSelect> = sparseSelect;

  // @ts-expect-error a color default that is not hex
  const badColor: CheckedPreviewControls<typeof namedColor> = namedColor;

  // @ts-expect-error key is swallowed by React
  const badName: CheckedPreviewControls<typeof reservedName> = reservedName;

  // @ts-expect-error constructor is already a member of every props object
  const badInherited: CheckedPreviewControls<typeof inheritedName> = inheritedName;

  assert.ok(propsMatch);
  assert.ok(
    [
      typed,
      checked,
      preview,
      needsMore,
      narrower,
      badSelect,
      badColor,
      badName,
      badInherited,
    ].every(Boolean),
  );
});

test("the schema accepts every descriptor kind as authored", () => {
  assert.deepEqual(previewControlsSchema.safeParse(orbControls).data, orbControls);
  assert.deepEqual(previewControlsSchema.safeParse({}).data, {});
});

test("the schema rejects descriptors the panel could not render honestly", () => {
  const rejected: unknown[] = [
    sparseSelect,
    reservedName,
    { ref: { default: true, type: "boolean" } },
    inheritedName,
    { toString: { default: "", type: "text" } },
    { valueOf: { default: 1, max: 2, min: 0, type: "number" } },
    { hasOwnProperty: { default: false, type: "boolean" } },
    { size: { default: "sm", options: [], type: "select" } },
    { size: { default: "sm", options: ["sm", { label: "Small", value: "sm" }], type: "select" } },
    { speed: { default: 1, max: 2, min: 0, stepp: 0.1, type: "number" } },
    { size: { default: "sm", options: [{ label: "Small", vlaue: "sm" }], type: "select" } },
    { speed: { default: 1, max: 0, min: 2, type: "number" } },
    { speed: { default: 5, max: 2, min: 0, type: "number" } },
    { speed: { default: 1, max: 2, min: 0, step: 0, type: "number" } },
    { speed: { default: Number.POSITIVE_INFINITY, max: 2, min: 0, type: "number" } },
    { tint: { default: "red", type: "color" } },
    { tint: { default: "#12345", type: "color" } },
    { flag: { default: "yes", type: "boolean" } },
    { flag: { default: 1, type: "range" } },
    ["not", "a", "record"],
    null,
  ];

  for (const input of rejected) {
    assert.equal(previewControlsSchema.safeParse(input).success, false, JSON.stringify(input));
  }

  const ownProto = Object.fromEntries([["__proto__", { default: false, type: "boolean" }]]);
  assert.deepEqual(previewControlsSchema.safeParse(ownProto).data, {});

  assert.equal(
    previewControlsSchema.safeParse({ tint: { default: "#AbC", type: "color" } }).success,
    true,
  );
});

test("groups are all-or-none and declared as contiguous runs", () => {
  const hue = { default: 0, group: "Color", max: 360, min: 0, type: "number" } as const;
  const tint = { default: "#fff", group: "Color", type: "color" } as const;
  const loop = { default: true, group: "Motion", type: "boolean" } as const;

  assert.equal(previewControlsSchema.safeParse({ hue, loop, tint }).success, false);
  assert.equal(
    previewControlsSchema.safeParse({ hue, plain: { default: false, type: "boolean" } }).success,
    false,
  );
  assert.equal(
    previewControlsSchema.safeParse({ hue, tint: { ...tint, group: "" } }).success,
    false,
  );
  assert.equal(
    previewControlsSchema.safeParse({ hue, loop, tint: { ...tint, group: "Motion" } }).success,
    true,
  );
  assert.equal(previewControlsSchema.safeParse({ hue, tint, loop }).success, true);
});

test("defaults seed one value per control", () => {
  assert.deepEqual(defaultControlValues(orbControls), {
    background: "#0a0a0a",
    caption: "",
    grain: false,
    hue: 0,
    quality: "high",
    rotationSpeed: 0.3,
  });
});

test("merging accepts valid values, clamps numbers and ignores the rest", () => {
  const current = { ...defaultControlValues(orbControls), caption: "kept" };

  assert.deepEqual(
    mergeControlValues(orbControls, current, {
      background: "#ff0000",
      grain: true,
      hue: 720,
      quality: "low",
      rotationSpeed: -1,
      unknown: "dropped",
    }),
    {
      background: "#ff0000",
      caption: "kept",
      grain: true,
      hue: 360,
      quality: "low",
      rotationSpeed: 0,
    },
  );

  assert.deepEqual(
    mergeControlValues(orbControls, current, {
      background: "red",
      grain: "true",
      hue: "90",
      quality: "medium",
      rotationSpeed: Number.NaN,
    }),
    current,
  );
});

test("merging restores a control missing from the current values", () => {
  assert.deepEqual(mergeControlValues(orbControls, {}, { hue: 12 }), {
    ...defaultControlValues(orbControls),
    hue: 12,
  });
});

test("merging never reads a value inherited from Object.prototype", () => {
  const inheritedText = { toString: { default: "plain", type: "text" } } as const;

  assert.deepEqual(mergeControlValues(inheritedText, {}, {}), { toString: "plain" });
});

const spatialControls = {
  corner: { type: "anchor", default: "top left", options: ["top left", "bottom right"] },
  scale: { type: "vector", min: 0, max: 3, default: [1, 1], linked: true },
  span: { type: "range", min: 0, max: 10, default: [1, 8] },
  travel: { type: "progress", duration: 2, default: 0 },
  chart: { type: "monitor", source: "travel" },
} as const;

test("coordinate props retain their dimensions and omit the monitor across the frame boundary", () => {
  const defaults = defaultControlValues(spatialControls);

  const expected: ControlValues<typeof spatialControls> = {
    corner: "bottom right",
    scale: [1.5, 2],
    span: [4, 9],
    travel: 0.5,
  };

  const controls = previewControlsSchema.parse(structuredClone(spatialControls));
  assert.ok(!Object.hasOwn(defaults, "chart"));
  assert.deepEqual(mergeControlValues(controls, defaults, { ...expected, chart: 3 }), expected);
  assert.deepEqual(
    mergeControlValues(controls, defaults, {
      corner: "center",
      scale: [2, 2, 2],
      span: [8, 1],
      travel: 2,
    }),
    defaults,
  );
});

test("control declarations reject unsupported anchors, bad geometry and unbound monitors", () => {
  for (const invalid of [
    { ...spatialControls.corner, default: "top" },
    { ...spatialControls.scale, default: [1] },
    { ...spatialControls.span, default: [-1, 3] },
    { ...spatialControls.travel, duration: 0 },
    { type: "monitor", source: "missing" },
    { type: "angle", default: 361 },
    { type: "stepper", default: 1.5, min: 1, max: 3 },
    { type: "seed", default: 5, min: 0, max: 4 },
    { type: "path", default: "M 0 0 C 20 30 120 80 90 100" },
    { type: "gradient", default: "linear-gradient(90deg, #123456 90%, #abcdef 20%)" },
  ]) {
    assert.equal(
      previewControlsSchema.safeParse({ invalid }).success,
      false,
      JSON.stringify(invalid),
    );
  }
});

test("visual fields only pass supported CSS fills and cubic path data", () => {
  const controls = previewControlsSchema.parse({
    fill: { type: "gradient", default: "linear-gradient(90deg, #000000 0%, #ffffff 100%)" },
    trail: { type: "path", default: "M 0 0 C 10 20 30 40 50 60" },
  });

  const defaults = defaultControlValues(controls);

  const next = {
    fill: "linear-gradient(180deg, #ff0000 5%, #ff00ff 45%, #ffffff 90%)",
    trail: "M 10 10 C 10 30 20 60 40 40 C 60 40 90 50 80 70",
  };

  assert.deepEqual(mergeControlValues(controls, defaults, next), next);

  for (const fill of [
    "radial-gradient(circle, #00000000 0%, #ffffff 100%)",
    "conic-gradient(from 360deg, #000000 0%, #ffffff80 100%)",
  ]) {
    assert.equal(mergeControlValues(controls, defaults, { fill }).fill, fill);
  }

  for (const fill of [
    "radial-gradient(circle, #0000000 0%, #ffffff 100%)",
    "conic-gradient(from 361deg, #000000 0%, #ffffff 100%)",
  ]) {
    assert.equal(mergeControlValues(controls, defaults, { fill }).fill, defaults.fill);
  }

  assert.deepEqual(
    mergeControlValues(controls, defaults, { fill: "url(elsewhere)", trail: "garbage" }),
    defaults,
  );
});

const catalogControls = {
  cover: {
    type: "image",
    default: "",
    options: ["/first.png", { label: "Second", value: "/second.webp" }],
  },
  offset: { type: "pad", default: { x: 0, y: 0 } },
  response: { type: "spring", default: { stiffness: 420, damping: 32, mass: 1 } },
  fade: { type: "easing", default: { duration: 0.1, ease: [0, 0, 1, 1] } },
  replay: { type: "action", default: 0 },
} as const;

test("catalog controls round trip through the preview message boundary", () => {
  const controls = previewControlsSchema.parse(structuredClone(catalogControls));

  const values: ControlValues<typeof catalogControls> = {
    cover: "/second.webp",
    offset: { x: -0.2, y: 1 },
    response: { visualDuration: 0.4, bounce: 0.25 },
    fade: { duration: 1, ease: [0.3, -0.2, 0.6, 1.2] },
    replay: 2,
  };

  assert.deepEqual(mergeControlValues(controls, {}, structuredClone(values)), values);

  const switched = {
    ...values,
    fade: catalogControls.response.default,
    response: catalogControls.fade.default,
  };

  assert.deepEqual(mergeControlValues(controls, values, switched), switched);
  const upload = "data:image/png;base64,iVBORw0KGgo=";
  assert.equal(mergeControlValues(controls, values, { cover: upload }).cover, upload);
  assert.deepEqual(
    mergeControlValues(controls, values, {
      cover: "https://example.com/unlisted.png",
      offset: { x: 1.2, y: 0 },
      response: { stiffness: 1, damping: 2, mass: 0 },
      fade: { duration: 1, ease: [2, 0, 1, 1] },
      replay: 1.5,
    }),
    values,
  );
});

const field = (group: string) => ({ type: "boolean", default: false, group });

test("folder paths must be contiguous and contain named levels", () => {
  assert.equal(
    previewControlsSchema.safeParse({ a: field("A/B"), b: field("B"), c: field("A/C") }).success,
    false,
  );
  assert.equal(previewControlsSchema.safeParse({ a: field("A//B") }).success, false);
});
