import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { initialPosts, postsReducer, savedTitle, saveOptions } from "./posts-state.ts";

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

  test("closes once a row is picked", () => {
    const { state } = opened();

    assert.equal(postsReducer(state, { type: "close" }).kind, "closed");
  });
});

describe("savedTitle", () => {
  test("says where a post went, or that it was there already", () => {
    assert.equal(savedTitle("motion", "saved"), "Saved to motion");
    assert.equal(savedTitle("motion", "added"), "Added to motion");
    assert.equal(savedTitle("motion", "kept"), "Already in motion");
    assert.equal(savedTitle(null, "saved"), "Saved");
    assert.equal(savedTitle(null, "kept"), "Already saved");
  });
});
