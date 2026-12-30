import assert from "node:assert/strict";
import { test } from "node:test";

import { initialWorkspace, reduceWorkspace } from "./workspace-state.ts";
import type { WorkspaceAction, WorkspaceState } from "./workspace-state.ts";

const run = (...actions: WorkspaceAction[]) => {
  let state: WorkspaceState = initialWorkspace("dial");

  for (const action of actions) {
    state = reduceWorkspace(state, action);
  }

  return state;
};

test("selecting another component ends inspecting", () => {
  const state = run({ type: "toggle-inspect" }, { slug: "shutter", type: "select" });

  assert.equal(state.slug, "shutter");
  assert.equal(state.inspect, false);
});

test("selecting the active component keeps inspecting", () => {
  const state = run({ type: "toggle-inspect" }, { slug: "dial", type: "select" });

  assert.equal(state.inspect, true);
});

test("each component keeps its own width", () => {
  const state = run(
    { type: "resize", width: 375 },
    { slug: "shutter", type: "select" },
    { type: "resize", width: 720 },
    { slug: "dial", type: "select" },
  );

  assert.deepEqual(state.widths, { dial: 375, shutter: 720 });
});

test("ending an inspect that is off changes nothing", () => {
  const start = initialWorkspace("dial");

  assert.equal(reduceWorkspace(start, { type: "end-inspect" }), start);
});
