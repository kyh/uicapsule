import assert from "node:assert/strict";
import { test } from "node:test";

import type { PreviewControls } from "#/lib/preview-controls.ts";
import { livePropsFor, reduceLiveProps } from "./live-props-state.ts";
import type { LivePropsAction, LivePropsSession } from "./live-props-state.ts";

const controls = {
  size: { default: 40, max: 100, min: 0, type: "number" },
  tone: { default: "warm", options: ["warm", "cool"], type: "select" },
} satisfies PreviewControls;

const run = (...actions: LivePropsAction[]) => {
  let session: LivePropsSession = null;

  for (const action of actions) {
    session = reduceLiveProps(session, action);
  }

  return session;
};

const valuesOf = (session: LivePropsSession) =>
  session?.props.status === "ready" ? session.props.values : undefined;

test("a frame that has not announced is loading", () => {
  assert.deepEqual(livePropsFor("dial", null), { status: "loading" });
  assert.deepEqual(livePropsFor(null, null), { status: "none" });
});

test("announcing starts every control at its default", () => {
  assert.deepEqual(valuesOf(run({ controls, slug: "dial", type: "announce" })), {
    size: 40,
    tone: "warm",
  });
});

test("a re-announce of the same slug keeps the values set", () => {
  const session = run(
    { controls, slug: "dial", type: "announce" },
    { name: "size", type: "set", value: 80 },
    { controls, slug: "dial", type: "announce" },
  );

  assert.deepEqual(valuesOf(session), { size: 80, tone: "warm" });
});

test("another slug starts over at the defaults", () => {
  const session = run(
    { controls, slug: "dial", type: "announce" },
    { name: "size", type: "set", value: 80 },
    { controls, slug: "knob", type: "announce" },
  );

  assert.deepEqual(valuesOf(session), { size: 40, tone: "warm" });
});

test("reset puts every value back to its default", () => {
  const session = run(
    { controls, slug: "dial", type: "announce" },
    { name: "tone", type: "set", value: "cool" },
    { type: "reset" },
  );

  assert.deepEqual(valuesOf(session), { size: 40, tone: "warm" });
});

test("a preview without controls has none, and setting a value does nothing", () => {
  const session = run(
    { controls: null, slug: "dial", type: "announce" },
    { name: "size", type: "set", value: 80 },
  );

  assert.deepEqual(livePropsFor("dial", session), { status: "none" });
});

test("the session of another slug reads as loading", () => {
  const session = run({ controls, slug: "dial", type: "announce" });

  assert.deepEqual(livePropsFor("knob", session), { status: "loading" });
});

test("reset restores inputs without firing an action again", () => {
  const replay = { default: 0, type: "action" } as const;

  const session = run(
    { type: "announce", slug: "film", controls: { ...controls, replay } },
    { type: "set", name: "replay", value: 1 },
    { type: "set", name: "size", value: 10 },
    { type: "reset" },
  );

  assert.deepEqual(valuesOf(session), { size: 40, tone: "warm", replay: 1 });
});
