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

test("opening starts on Trending with nothing typed", () => {
  assert.deepEqual(run({ type: "open" }), {
    filters: false,
    query: "",
    status: "open",
    view: "trending",
  });
});

test("reopening forgets the last query and list", () => {
  const state = run(
    { type: "open" },
    { query: "dial", type: "type" },
    { type: "browse", view: "style" },
    { type: "close" },
    { type: "toggle" },
  );

  assert.deepEqual(state, { filters: false, query: "", status: "open", view: "trending" });
});

test("toggle closes an open dialog", () => {
  assert.deepEqual(run({ type: "open" }, { type: "toggle" }), closedSearch);
});

test("typing and browsing do nothing while closed", () => {
  assert.equal(
    run({ query: "dial", type: "type" }, { type: "browse", view: "style" }),
    closedSearch,
  );
});

test("filter opens fresh on the filters", () => {
  assert.deepEqual(run({ query: "dial", type: "type" }, { type: "filter" }), {
    filters: true,
    query: "",
    status: "open",
    view: "trending",
  });
});
