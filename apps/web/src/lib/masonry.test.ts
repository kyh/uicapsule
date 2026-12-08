import assert from "node:assert/strict";
import { test } from "node:test";

import { dealColumns } from "./masonry.ts";

const height = (item: number) => item;

test("each item goes to the shortest column, the first on a tie", () => {
  assert.deepEqual(dealColumns([5, 1, 2, 1, 3, 4], 2, height), [
    [5, 4],
    [1, 2, 1, 3],
  ]);
});

test("one column keeps the order", () => {
  assert.deepEqual(dealColumns([3, 1, 2], 1, height), [[3, 1, 2]]);
});
