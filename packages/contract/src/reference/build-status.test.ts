import assert from "node:assert/strict";
import { test } from "node:test";

import { buildStatusesBefore, isInFlight, referenceBuildState } from "./build-status.ts";

test("a build only moves forward: queued, building, then ready or failed", () => {
  assert.deepEqual(buildStatusesBefore("queued"), []);
  assert.deepEqual(buildStatusesBefore("building"), ["queued"]);
  assert.deepEqual(buildStatusesBefore("ready"), ["building"]);
  assert.deepEqual(buildStatusesBefore("failed"), ["queued", "building"]);
});

test("queued and building are under way; ready and failed are done", () => {
  assert.deepEqual((["queued", "building", "ready", "failed"] as const).map(isInFlight), [
    true,
    true,
    false,
    false,
  ]);
});

test("a reference reads as building while any build is under way, then built once any is ready", () => {
  assert.equal(referenceBuildState([]), "saved");
  assert.equal(referenceBuildState([{ status: "ready" }, { status: "queued" }]), "building");
  assert.equal(referenceBuildState([{ status: "failed" }, { status: "ready" }]), "built");
  assert.equal(referenceBuildState([{ status: "failed" }, { status: "failed" }]), "failed");
});
