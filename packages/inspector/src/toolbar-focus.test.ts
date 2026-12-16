import assert from "node:assert/strict";
import { test } from "node:test";

import { toolbarTarget } from "./toolbar-focus.ts";

test("arrows step through the tools and wrap at the ends", () => {
  assert.equal(toolbarTarget("ArrowRight", 0, 3), 1);
  assert.equal(toolbarTarget("ArrowRight", 2, 3), 0);
  assert.equal(toolbarTarget("ArrowLeft", 0, 3), 2);
  assert.equal(toolbarTarget("ArrowLeft", 2, 3), 1);
});

test("Home and End jump to the first and last tool", () => {
  assert.equal(toolbarTarget("Home", 2, 3), 0);
  assert.equal(toolbarTarget("End", 0, 3), 2);
});

test("from outside the tools, Right starts at the first and Left at the last", () => {
  assert.equal(toolbarTarget("ArrowRight", -1, 3), 0);
  assert.equal(toolbarTarget("ArrowLeft", -1, 3), 2);
});

test("other keys and an empty bar move nothing", () => {
  assert.equal(toolbarTarget("ArrowUp", 0, 3), null);
  assert.equal(toolbarTarget("Tab", 0, 3), null);
  assert.equal(toolbarTarget("Home", 0, 0), null);
});
