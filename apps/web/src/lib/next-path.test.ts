import assert from "node:assert/strict";
import { test } from "node:test";

import { nextPath } from "./next-path.ts";

test("returns a path on this site", () => {
  assert.equal(nextPath("?next=%2Fshare%3Furl%3Dx"), "/share?url=x");
});

test("refuses anything that leaves the site, and no next", () => {
  assert.equal(nextPath(""), null);
  assert.equal(nextPath("?next=https%3A%2F%2Fevil.example"), null);
  assert.equal(nextPath("?next=%2F%2Fevil.example"), null);
  assert.equal(nextPath("?next=%2F%5Cevil.example"), null);
});
