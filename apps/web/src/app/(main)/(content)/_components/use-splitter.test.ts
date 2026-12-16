import assert from "node:assert/strict";
import { test } from "node:test";

import { dragSize, keySize } from "./use-splitter.ts";
import type { SplitterGeometry } from "./use-splitter.ts";

const props = {
  axis: "x",
  keys: { grow: "ArrowLeft", shrink: "ArrowRight", step: 24 },
  max: 480,
  min: 240,
  sign: -1,
} satisfies SplitterGeometry;

const preview = {
  axis: "x",
  keys: { grow: "ArrowRight", shrink: "ArrowLeft", step: 16 },
  max: 4000,
  min: 375,
  scale: 2,
  sign: 1,
} satisfies SplitterGeometry;

test("a right-hand panel grows as the pointer moves left, clamped to its bounds", () => {
  assert.deepEqual(dragSize(props, 300, -50, true), { size: 350, type: "resize" });
  assert.deepEqual(dragSize(props, 300, -500, true), { size: 480, type: "resize" });
  assert.deepEqual(dragSize(props, 300, 100, true), { size: 240, type: "resize" });
});

test("dragging past half the minimum collapses only a collapsible splitter", () => {
  assert.deepEqual(dragSize(props, 300, 190, true), { type: "collapse" });
  assert.deepEqual(dragSize(props, 300, 190, false), { size: 240, type: "resize" });
});

test("a centred box moves twice the pointer's travel", () => {
  assert.deepEqual(dragSize(preview, 720, 40, false), { size: 800, type: "resize" });
  assert.equal(keySize(preview, 720, "ArrowRight"), 752);
});

test("keys step and clamp, and other keys are left alone", () => {
  assert.equal(keySize(props, 300, "ArrowLeft"), 324);
  assert.equal(keySize(props, 250, "ArrowRight"), 240);
  assert.equal(keySize(props, 300, "ArrowUp"), null);
});
