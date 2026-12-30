import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILD_STATUSES } from "@repo/contract/build/build-status";
import { REFERENCE_STATUSES } from "@repo/contract/reference/reference-schema";
import { build } from "@repo/db/drizzle-schema-build";
import { reference } from "@repo/db/drizzle-schema-reference";

test("the database's status columns allow exactly the contract's statuses", () => {
  assert.deepEqual(reference.status.enumValues, REFERENCE_STATUSES);
  assert.deepEqual(build.status.enumValues, BUILD_STATUSES);
});
