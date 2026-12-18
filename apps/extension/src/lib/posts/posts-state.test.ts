import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { initialPosts, postsReducer, saveOptions } from "./posts-state.ts";
import type { PostsState } from "./posts-state.ts";

const tags = [
  { count: 3, name: "software", preview: null },
  { count: 12, name: "saas", preview: null },
  { count: 18, name: "motion", preview: null },
];

const target = { media: [], read: () => null, url: "https://x.com/a/status/1" };

const opened = (run = Symbol("run")) => {
  const state = postsReducer(initialPosts, { run, target, type: "open" });

  return { run, state: postsReducer(state, { run, tags, type: "tags" }) };
};

describe("saveOptions", () => {
  test("with nothing typed, offers auto tags and every tag", () => {
    assert.deepEqual(
      saveOptions(tags, "").map((option) => option.kind),
      ["auto", "tag", "tag", "tag"],
    );
  });

  test("typed, filters tags and offers a new one named as tags are", () => {
    assert.deepEqual(saveOptions(tags, "Sa"), [
      { kind: "tag", tag: tags[1] },
      { kind: "create", name: "sa" },
    ]);
    assert.deepEqual(saveOptions(tags, "Onboarding Flow").at(-1), {
      kind: "create",
      name: "onboarding-flow",
    });
  });

  test("offers no new tag when one is named exactly that", () => {
    assert.deepEqual(saveOptions(tags, "SaaS"), [{ kind: "tag", tag: tags[1] }]);
  });
});

describe("postsReducer", () => {
  test("moving wraps around the rows shown", () => {
    const { state } = opened();
    const up = postsReducer(state, { by: -1, type: "move" });

    assert.equal(up.kind === "picking" ? up.active : -1, 3);
  });

  test("typing puts the first row back in focus", () => {
    const { state } = opened();
    const moved = postsReducer(state, { by: 2, type: "move" });
    const typed = postsReducer(moved, { query: "mo", type: "query" });

    assert.equal(typed.kind === "picking" ? typed.active : -1, 0);
  });

  test("a pick saves, and its result settles it", () => {
    const { run, state } = opened();
    const saving = postsReducer(state, { tag: "motion", type: "pick" });

    assert.equal(saving.kind, "saving");

    const saved = postsReducer(saving, {
      result: { name: "Dock", ok: true, outcome: "saved", url: "https://u.test/ui/ref_1" },
      run,
      type: "result",
    });

    assert.equal(saved.kind, "saved");
  });

  test("a result from an earlier opening is dropped", () => {
    const { state } = opened();
    const saving = postsReducer(state, { tag: null, type: "pick" });

    const stale: PostsState = postsReducer(saving, {
      result: { ok: false, reason: "no", signedOut: false },
      run: Symbol("earlier"),
      type: "result",
    });

    assert.equal(stale.kind, "saving");
  });

  test("a failed save can be tried again", () => {
    const { run, state } = opened();
    const saving = postsReducer(state, { tag: null, type: "pick" });

    const failed = postsReducer(saving, {
      result: { ok: false, reason: "offline", signedOut: false },
      run,
      type: "result",
    });

    const again = postsReducer(failed, { tag: null, type: "pick" });

    assert.equal(again.kind, "saving");
  });
});
