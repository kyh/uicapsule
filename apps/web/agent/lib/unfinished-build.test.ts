import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { sessionEndedError, turnEndedError } from "./unfinished-build.ts";

describe("unfinished build errors", () => {
  test("name how the turn ended, a completed one included", () => {
    assert.match(turnEndedError("completed"), /without publishing/u);
    assert.match(turnEndedError("cancelled"), /stopped/u);
    assert.match(turnEndedError("failed"), /failed/u);
  });

  test("name how the session ended", () => {
    assert.match(sessionEndedError("failed"), /failed/u);
    assert.match(sessionEndedError("completed"), /session ended/u);
  });
});
