import assert from "node:assert/strict";
import { test } from "node:test";

import { closedSearch, reduceSearch } from "./search-state.ts";
import type { SearchAction, SearchState } from "./search-state.ts";

const run = (...actions: SearchAction[]) => {
  let state: SearchState = closedSearch;

  for (const action of actions) {
    state = reduceSearch(state, action);
  }

  return state;
};

test("opening picks drawer or dialog", () => {
  assert.deepEqual(run({ drawer: true, type: "open" }), { drawer: true, status: "open" });
  assert.deepEqual(run({ drawer: false, type: "open" }), { drawer: false, status: "open" });
});

test("toggle opens, then closes", () => {
  assert.equal(run({ drawer: false, type: "toggle" }).status, "open");
  assert.equal(
    run({ drawer: false, type: "toggle" }, { drawer: false, type: "toggle" }).status,
    "closed",
  );
});

test("closing keeps the drawer, so its exit plays in the drawer", () => {
  assert.deepEqual(run({ drawer: true, type: "open" }, { type: "close" }), {
    drawer: true,
    status: "closed",
  });
});

test("the container chosen at open holds until close", () => {
  assert.deepEqual(run({ drawer: true, type: "open" }, { drawer: false, type: "toggle" }), {
    drawer: true,
    status: "closed",
  });
});
