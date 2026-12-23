import assert from "node:assert/strict";
import { test } from "node:test";

import { initialOverlay, isDoneWith, reduceOverlay } from "./overlay-state.ts";
import type { OverlayEvent, OverlayState } from "./overlay-state.ts";

const fields = {
  authorName: "",
  authorUrl: "",
  creditName: "",
  creditUrl: "",
  description: "",
  name: "Button",
  tags: "",
};

const shot = { base64: "", name: "shot.png", type: "image/png" };

const captured = (run: symbol) =>
  ({
    initial: fields,
    picked: { label: "Area", rect: { height: 40, width: 80, x: 0, y: 0 } },
    run,
    shot,
    type: "captured",
    url: "blob:shot",
  }) satisfies OverlayEvent;

const run = (start: OverlayState, ...events: OverlayEvent[]) => {
  let state = start;

  for (const event of events) {
    state = reduceOverlay(state, event);
  }

  return state;
};

const open = (id: symbol) =>
  run(initialOverlay, { page: false, run: id, type: "capture" }, captured(id));

test("a capture opens the dialog with nothing attached and the account unknown", () => {
  const state = open(Symbol("a"));

  assert.equal(state.kind, "dialog");
  assert.equal(state.kind === "dialog" ? state.session : "", null);
  assert.equal(state.kind === "dialog" ? state.busy : "", null);
});

test("a failed capture goes back to the page", () => {
  const id = Symbol("a");

  const state = run(
    initialOverlay,
    { page: true, run: id, type: "capture" },
    { run: id, type: "capture-failed" },
  );

  assert.deepEqual(state, initialOverlay);
});

test("a capture only starts from the page", () => {
  const state = open(Symbol("a"));

  assert.equal(reduceOverlay(state, { page: false, run: Symbol("b"), type: "capture" }), state);
});

test("attaching a video blocks saving until it is done", () => {
  const id = Symbol("a");

  const working = run(open(id), {
    chip: { state: "working", text: "Fetching" },
    run: id,
    type: "video-progress",
  });

  assert.equal(working.kind === "dialog" ? working.busy : null, "Attaching video…");

  const done = run(working, { links: ["https://x"], run: id, type: "video-done", video: null });

  assert.equal(done.kind === "dialog" ? done.busy : "", null);
  assert.deepEqual(done.kind === "dialog" ? done.links : [], ["https://x"]);
});

test("results for a cancelled capture are dropped", () => {
  const first = Symbol("first");
  const second = Symbol("second");

  const state = run(
    open(first),
    { type: "cancel" },
    { page: false, run: second, type: "capture" },
    captured(second),
    { run: first, session: { email: "a@b.c", state: "signed-in" }, type: "session" },
    { run: first, type: "saved" },
  );

  assert.equal(state.kind, "dialog");
  assert.equal(state.kind === "dialog" ? state.session : "", null);
});

test("a late screenshot after closing the dialog never opens the dialog", () => {
  const id = Symbol("a");

  const state = run(
    initialOverlay,
    { page: false, run: id, type: "capture" },
    { type: "cancel" },
    captured(id),
  );

  assert.deepEqual(state, initialOverlay);
});

test("a failed save keeps the dialog with the problem and clears field errors", () => {
  const id = Symbol("a");

  const state = run(
    open(id),
    { run: id, type: "saving" },
    { errors: { name: "Too long" }, run: id, type: "invalid" },
    { run: id, type: "saving" },
    { problem: "Offline", run: id, type: "save-failed" },
  );

  assert.equal(state.kind === "dialog" ? state.problem : null, "Offline");
  assert.deepEqual(state.kind === "dialog" ? state.errors : null, {});
  assert.equal(state.kind === "dialog" ? state.busy : "", null);
});

test("a save ends the overlay's run", () => {
  const id = Symbol("a");

  assert.deepEqual(run(open(id), { run: id, type: "saved" }), { kind: "done", run: id });
});

test("a toast ends only the overlay its own capture finished", () => {
  const first = Symbol("first");
  const second = Symbol("second");

  assert.equal(isDoneWith(run(open(first), { run: first, type: "saved" }), first), true);

  const movedOn = run(
    open(first),
    { run: first, type: "saving" },
    { type: "cancel" },
    { run: first, type: "saved" },
  );

  assert.equal(isDoneWith(movedOn, first), false);

  const next = run(movedOn, { page: false, run: second, type: "capture" }, captured(second));

  assert.equal(isDoneWith(next, first), false);
  assert.equal(isDoneWith(run(next, { run: second, type: "saved" }), first), false);
});
