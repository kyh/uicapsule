import assert from "node:assert/strict";
import { test } from "node:test";

import { orphanedBlobs } from "./orphans.ts";

const cutoff = new Date("2026-12-01T00:00:00Z");
const old = new Date("2026-11-20T00:00:00Z");
const fresh = new Date("2026-12-01T12:00:00Z");

test("deletes an old build nothing keeps, and only that build", () => {
  const blobs = [
    { pathname: "components/u1/dial/b1/index.js", uploadedAt: old },
    { pathname: "components/u1/dial/b1/index.css", uploadedAt: old },
    { pathname: "components/u1/dial/b2/index.js", uploadedAt: old },
  ];

  assert.deepEqual(
    orphanedBlobs(blobs, { cutoff, depth: 4, keep: new Set(["components/u1/dial/b2"]) }),
    ["components/u1/dial/b1/index.js", "components/u1/dial/b1/index.css"],
  );
});

test("leaves a group alone while any of its files is recent", () => {
  const blobs = [
    { pathname: "captures/anonymous/c1/a.png", uploadedAt: old },
    { pathname: "captures/anonymous/c1/b.png", uploadedAt: fresh },
  ];

  assert.deepEqual(orphanedBlobs(blobs, { cutoff, depth: 3, keep: new Set() }), []);
});
