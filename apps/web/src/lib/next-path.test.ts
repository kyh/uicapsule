import assert from "node:assert/strict";
import { test } from "node:test";

import { nextPath } from "./next-path.ts";

const ORIGIN = "https://www.uicapsule.com";

test("returns a path on this site", () => {
  assert.equal(nextPath("?next=%2Fshare%3Furl%3Dx", ORIGIN), `${ORIGIN}/share?url=x`);
});

test("hands back a path that normalizes to //host as a page on this site", () => {
  assert.equal(nextPath("?next=%2F..%2F%2Fevil.example", ORIGIN), `${ORIGIN}//evil.example`);
});

test("refuses anything that leaves the site, and no next", () => {
  for (const next of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
  ]) {
    assert.equal(nextPath(`?${new URLSearchParams({ next }).toString()}`, ORIGIN), null, next);
  }

  assert.equal(nextPath("", ORIGIN), null);
});
