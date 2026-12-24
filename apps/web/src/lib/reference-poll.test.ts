import assert from "node:assert/strict";
import { test } from "node:test";

import { referencePollMs } from "./reference-poll.ts";

test("a reference polls while its save settles, slower while a build is under way, then stops", () => {
  assert.equal(referencePollMs({ builds: [], status: "enriching" }), 2000);
  assert.equal(
    referencePollMs({ builds: [{ status: "queued" }, { status: "failed" }], status: "ready" }),
    10_000,
  );
  assert.equal(referencePollMs({ builds: [{ status: "building" }], status: "ready" }), 10_000);
  assert.equal(
    referencePollMs({ builds: [{ status: "failed" }, { status: "ready" }], status: "ready" }),
    false,
  );
  assert.equal(referencePollMs(undefined), false);
});
