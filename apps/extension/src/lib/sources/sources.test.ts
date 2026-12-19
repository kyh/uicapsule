import assert from "node:assert/strict";
import { test } from "node:test";

import { shotUrl } from "./dribbble-post.ts";
import { metaPost, metaRecord } from "./page-post.ts";
import { pinImageSources } from "./pinterest-post.ts";
import { photoSources, statusUrl } from "./x-post.ts";

test("any link into a post on X gives the post's own address", () => {
  assert.equal(
    statusUrl("https://twitter.com/ana/status/123/photo/1"),
    "https://x.com/ana/status/123",
  );
  assert.equal(statusUrl("https://x.com/ana"), null);
  assert.equal(statusUrl("https://example.com/ana/status/1"), null);
});

test("a photo on X is asked for at its original size, then large", () => {
  assert.deepEqual(photoSources("https://pbs.twimg.com/media/Abc?format=jpg&name=small"), [
    "https://pbs.twimg.com/media/Abc?format=jpg&name=orig",
    "https://pbs.twimg.com/media/Abc?format=jpg&name=large",
  ]);
  assert.deepEqual(photoSources("https://cdn.example.com/a.png"), [
    "https://cdn.example.com/a.png",
  ]);
});

test("a page's tags give its post: video with its image as the still, author and time", () => {
  const meta = metaRecord([
    ["og:title", "Card stack"],
    ["og:title", "ignored duplicate"],
    ["og:description", "Cards that fan out"],
    ["og:video", "https://cdn.example.com/a.mp4"],
    ["og:image", "https://cdn.example.com/a.jpg"],
    ["twitter:creator", "@lin"],
    ["article:published_time", "2026-12-01T00:00:00Z"],
    ["viewport", "width=device-width"],
  ]);

  assert.equal(meta.viewport, undefined);
  assert.equal(meta["og:title"], "Card stack");

  assert.deepEqual(metaPost(meta, "Card stack | Studio", "https://example.com/cards"), {
    author: { name: "@lin", url: "https://x.com/lin" },
    media: [
      {
        kind: "video",
        poster: "https://cdn.example.com/a.jpg",
        sources: ["https://cdn.example.com/a.mp4"],
      },
    ],
    meta,
    publishedAt: "2026-12-01T00:00:00Z",
    site: "page",
    text: "Cards that fan out",
    title: "Card stack",
    url: "https://example.com/cards",
  });
});

test("a pin image is asked for as its original first, then its big renditions", () => {
  assert.deepEqual(pinImageSources("https://i.pinimg.com/236x/13/c9/50/13c950b62f.jpg"), [
    "https://i.pinimg.com/originals/13/c9/50/13c950b62f.jpg",
    "https://i.pinimg.com/1200x/13/c9/50/13c950b62f.jpg",
    "https://i.pinimg.com/736x/13/c9/50/13c950b62f.jpg",
  ]);
  assert.deepEqual(pinImageSources("https://example.com/a.jpg"), ["https://example.com/a.jpg"]);
});

test("a Dribbble shot's address drops its slug, and is null off a shot", () => {
  assert.equal(
    shotUrl("https://dribbble.com/shots/27990056-OfficeMaid?utm=1"),
    "https://dribbble.com/shots/27990056",
  );
  assert.equal(shotUrl("https://dribbble.com/shots/popular"), null);
  assert.equal(shotUrl("https://example.com/shots/1"), null);
});
