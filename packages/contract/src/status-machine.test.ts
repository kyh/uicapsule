import assert from "node:assert/strict";
import { test } from "node:test";

import { statusMachine } from "./status-machine.ts";

const door = statusMachine(["open", "closing", "shut", "jammed"], {
  closing: ["shut", "jammed"],
  jammed: [],
  open: ["closing", "jammed"],
  shut: [],
});

test("a status is reached only from the ones that list it as a move", () => {
  assert.deepEqual(door.before("closing"), ["open"]);
  assert.deepEqual(door.before("jammed"), ["open", "closing"]);
  assert.deepEqual(door.before("open"), []);
});

test("a row is moving until it has nowhere left to go", () => {
  assert.deepEqual(door.moving, ["open", "closing"]);
  assert.ok(door.isMoving("open"));
  assert.ok(!door.isMoving("shut"));
});
