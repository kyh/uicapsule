import assert from "node:assert/strict";
import { test } from "node:test";

import { initialCapture, reduceCapture } from "./capture-state.ts";
import type { CaptureEvent, CaptureState } from "./capture-state.ts";

const area = { kind: "area", rect: { height: 40, width: 80, x: 10, y: 20 } } as const;

const run = (start: CaptureState, ...events: CaptureEvent[]) => {
  let state = start;

  for (const event of events) {
    state = reduceCapture(state, event);
  }

  return state;
};

test("the bar starts picking with the select tool to annotate with", () => {
  assert.deepEqual(initialCapture(null), {
    lastAnnotate: "select",
    selection: null,
    tool: "inspect",
  });
});

test("Inspect leaves Visible area and goes back to picking", () => {
  const state = run(initialCapture(null), { type: "visible" }, { type: "inspect" });

  assert.equal(state.selection, null);
  assert.equal(state.tool, "inspect");
});

test("Inspect keeps an element or area that was picked", () => {
  const state = run(initialCapture(area), { tool: "pen", type: "tool" }, { type: "inspect" });

  assert.equal(state.selection, area);
  assert.equal(state.tool, "inspect");
});

test("the Capture group keeps Visible area", () => {
  const state = run(
    initialCapture(null),
    { type: "visible" },
    { tool: "arrow", type: "tool" },
    { tool: "inspect", type: "tool" },
  );

  assert.deepEqual(state.selection, { kind: "visible" });
  assert.equal(state.tool, "inspect");
});

test("Visible area switches back to the capture tools", () => {
  const state = run(initialCapture(area), { tool: "text", type: "tool" }, { type: "visible" });

  assert.deepEqual(state.selection, { kind: "visible" });
  assert.equal(state.tool, "inspect");
});

test("the Annotate group returns to the last annotate tool", () => {
  const state = run(
    initialCapture(null),
    { tool: "pen", type: "tool" },
    { tool: "inspect", type: "tool" },
    { tool: "last-annotate", type: "tool" },
  );

  assert.equal(state.tool, "pen");
  assert.equal(state.lastAnnotate, "pen");
});

test("unpicking drops the selection and goes back to picking", () => {
  const state = run(initialCapture(area), { tool: "arrow", type: "tool" }, { type: "unpick" });

  assert.equal(state.selection, null);
  assert.equal(state.tool, "inspect");
  assert.equal(state.lastAnnotate, "arrow");
});

test("a pick keeps the tool in hand", () => {
  const state = run(initialCapture(null), { selection: area, type: "pick" });

  assert.equal(state.selection, area);
  assert.equal(state.tool, "inspect");
});

test("Full page selects the whole page, and Inspect leaves it", () => {
  const page = run(initialCapture(area), { type: "page" });

  assert.deepEqual(page.selection, { kind: "page" });
  assert.equal(run(page, { type: "inspect" }).selection, null);
});
