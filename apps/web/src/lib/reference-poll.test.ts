import assert from "node:assert/strict";
import { test } from "node:test";

import { referencePollMs, referencesPollMs } from "./reference-poll.ts";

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

test("a list polls as often as its busiest reference, and stops once every one is settled", () => {
  const settled = { builds: [], status: "ready" } as const;
  const building = { builds: [{ status: "building" }], status: "ready" } as const;
  const enriching = { builds: [], status: "enriching" } as const;

  assert.equal(referencesPollMs([settled, building]), 10_000);
  assert.equal(referencesPollMs([settled, building, enriching]), 2000);
  assert.equal(referencesPollMs([settled]), false);
  assert.equal(referencesPollMs(), false);
});
