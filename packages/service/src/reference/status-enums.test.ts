import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILD_STATUSES } from "@repo/contract/reference/build-status";
import { REFERENCE_STATUSES } from "@repo/contract/reference/reference-schema";
import { reference, referenceBuild } from "@repo/db/drizzle-schema-reference";

test("the database's status columns allow exactly the contract's statuses", () => {
  assert.deepEqual(reference.status.enumValues, REFERENCE_STATUSES);
  assert.deepEqual(referenceBuild.status.enumValues, BUILD_STATUSES);
});
