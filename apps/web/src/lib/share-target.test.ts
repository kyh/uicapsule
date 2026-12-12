import assert from "node:assert/strict";
import { test } from "node:test";

import { sameLink, shareHref, shareSavesAtOnce, sharedLink } from "./share-target.ts";

test("takes the url parameter and the shared title", () => {
  assert.deepEqual(
    sharedLink({ text: "", title: "Smooth tabs", url: "https://example.com/tabs" }),
    { name: "Smooth tabs", named: true, note: "", url: "https://example.com/tabs" },
  );
});

test("finds the link inside text, as X on Android shares it, and drops its tracking", () => {
  assert.deepEqual(
    sharedLink({ text: "https://x.com/emilkowalski/status/1234567890?s=46&t=abc" }),
    {
      name: "Post by @emilkowalski",
      named: false,
      note: "",
      url: "https://x.com/emilkowalski/status/1234567890",
    },
  );
});

test("names a link from the text around it and keeps a long text as the note", () => {
  const text = `${"A drawer that springs open ".repeat(5)}https://example.com/drawer).`;
  const shared = sharedLink({ text });

  assert.equal(shared?.url, "https://example.com/drawer");
  assert.equal(shared?.name.length, 80);
  assert.ok(shared?.name.endsWith("…"));
  assert.equal(shared?.note, "A drawer that springs open ".repeat(5).trim());
});

test("keeps the text as the note when a title names the link", () => {
  assert.deepEqual(
    sharedLink({
      text: "look at this",
      title: "Dock",
      url: "https://example.com/?utm_source=x#top",
    }),
    { name: "Dock", named: true, note: "look at this", url: "https://example.com/" },
  );
});

test("falls back to the host for a bare link", () => {
  assert.equal(sharedLink({ url: "https://www.example.com/a" })?.name, "Saved from example.com");
});

test("refuses anything that isn't a web address", () => {
  assert.equal(sharedLink({}), null);
  assert.equal(sharedLink({ text: "no link here" }), null);
  assert.equal(sharedLink({ url: "data:text/html,hi" }), null);
  assert.equal(sharedLink({ url: ["ftp://example.com"] }), null);
});

test("saves at once only when the browser or the site opened the page", () => {
  assert.ok(shareSavesAtOnce("none"));
  assert.ok(shareSavesAtOnce("same-origin"));
  assert.ok(!shareSavesAtOnce("cross-site"));
  assert.ok(!shareSavesAtOnce("same-site"));
  assert.ok(!shareSavesAtOnce(null));
});

test("keeps a closing bracket that belongs to the link", () => {
  assert.equal(
    sharedLink({ text: "see (https://en.wikipedia.org/wiki/Dock_(macOS))." })?.url,
    "https://en.wikipedia.org/wiki/Dock_(macOS)",
  );
});

test("shares a link again from its /share address", () => {
  const link = sharedLink({ text: "nice", title: "Dock", url: "https://example.com/a?b=1" });

  assert.ok(link);
  assert.deepEqual(
    sharedLink(Object.fromEntries(new URL(shareHref(link), "http://x").searchParams)),
    link,
  );
});

test("matches the same page across tracking, hosts and slashes", () => {
  assert.ok(
    sameLink("https://x.com/a/status/1", "http://mobile.twitter.com/a/status/1/?s=46&utm_source=x"),
  );
  assert.ok(sameLink("https://www.example.com/a#top", "https://example.com/a"));
  assert.ok(!sameLink("https://example.com/a", "https://example.com/b"));
  assert.ok(!sameLink("not a link", "not a link"));
});
