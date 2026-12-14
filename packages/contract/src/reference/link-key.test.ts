import assert from "node:assert/strict";
import { test } from "node:test";

import { linkFallbackName, linkKey } from "./link-key.ts";

test("one key for the same page across tracking, hosts, slashes and fragments", () => {
  const key = linkKey("https://x.com/emil/status/1");

  assert.equal(key, "https://x.com/emil/status/1");

  for (const variant of [
    "http://mobile.twitter.com/emil/status/1/?s=46&t=abc",
    "https://www.x.com/emil/status/1#reply",
    "https://twitter.com/emil/status/1?utm_source=share",
  ]) {
    assert.equal(linkKey(variant), key, variant);
  }
});

test("keeps the parameters that pick the page, in one order", () => {
  assert.equal(linkKey("https://example.com/a?b=2&a=1"), linkKey("https://example.com/a?a=1&b=2"));
  assert.notEqual(linkKey("https://example.com/a?id=1"), linkKey("https://example.com/a?id=2"));
});

test("no key for anything that isn't a web link", () => {
  assert.equal(linkKey("not a link"), null);
  assert.equal(linkKey("data:text/html,hi"), null);
});

test("names a link saved with no name", () => {
  assert.equal(linkFallbackName("https://twitter.com/emil/status/1"), "Post by @emil");
  assert.equal(linkFallbackName("https://www.example.com/a"), "Saved from example.com");
});
