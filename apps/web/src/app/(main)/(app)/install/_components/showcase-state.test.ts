import assert from "node:assert/strict";
import { test } from "node:test";

import { initialShowcase, showcaseReducer } from "./showcase-state.ts";

test("a finished demo hands over to the next, and the last to the first", () => {
  const second = showcaseReducer(initialShowcase, { count: 2, type: "finished" });
  const first = showcaseReducer(second, { count: 2, type: "finished" });

  assert.deepEqual(second, { active: 1, lap: 1, pinned: false, run: 1 });
  assert.deepEqual(first, { active: 0, lap: 2, pinned: false, run: 2 });
});

test("a picked demo stays, and only its lap moves when it ends", () => {
  const picked = showcaseReducer(initialShowcase, { index: 2, type: "picked" });
  const again = showcaseReducer(picked, { count: 3, type: "finished" });

  assert.deepEqual(picked, { active: 2, lap: 1, pinned: true, run: 1 });
  assert.deepEqual(again, { active: 2, lap: 2, pinned: true, run: 1 });
});

test("picking the demo that is playing starts it over", () => {
  const picked = showcaseReducer(initialShowcase, { index: 0, type: "picked" });

  assert.equal(picked.active, 0);
  assert.equal(picked.run, 1);
});

test("a lone demo loops in place", () => {
  const looped = showcaseReducer(initialShowcase, { count: 1, type: "finished" });

  assert.deepEqual(looped, { active: 0, lap: 1, pinned: false, run: 0 });
});
