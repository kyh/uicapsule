import assert from "node:assert/strict";
import { test } from "node:test";

import { momentTimes, overviewTimes, SHEET_FRAMES } from "./frame-times.ts";

const STEP = 1 / 15;

const clip = (seconds: number, changedAt: (at: number) => number) =>
  Array.from({ length: Math.round(seconds / STEP) }, (_, index) => ({
    at: index * STEP,
    changed: changedAt(index * STEP),
  }));

test("an overview runs from the first frame to the last", () => {
  const times = overviewTimes(1, 16);

  assert.equal(times.length, SHEET_FRAMES);
  assert.deepEqual([times[0], times[1], times.at(-1)], [1, 2, 16]);
});

test("the moment holds a small element's slide, not the hard cut elsewhere", () => {
  const changes = clip(10, (at) => {
    if (at > 6 && at < 6.4) {
      return 0.03;
    }

    return Math.abs(at - 2) < STEP / 2 ? 1 : 0;
  });

  const times = momentTimes(changes, 0, 10);

  assert.ok(times !== null);
  assert.ok((times[0] ?? 0) > 5.8 && (times[0] ?? 0) <= 6.07);
  assert.ok((times.at(-1) ?? 0) >= 6.4);
});

test("a moment at the very end still fills its sheet", () => {
  const times = momentTimes(
    clip(10, (at) => (at > 9.7 ? 0.2 : 0)),
    0,
    10,
  );

  assert.ok((times?.at(-1) ?? 11) <= 10.001);
});

test("a clip where nothing moves, or one the overview already covers closely, has no moment", () => {
  assert.equal(
    momentTimes(
      clip(10, () => 0.0001),
      0,
      10,
    ),
    null,
  );
  assert.equal(
    momentTimes(
      clip(1, () => 0.5),
      0,
      1,
    ),
    null,
  );
});
