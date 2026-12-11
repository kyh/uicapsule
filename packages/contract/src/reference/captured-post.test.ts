import assert from "node:assert/strict";
import { test } from "node:test";

import { capturedPostSchema } from "./captured-post.ts";

test("a captured post keeps web media and drops what can't be fetched", () => {
  const post = capturedPostSchema.parse({
    author: { name: "Ana", url: "ftp://x.com/ana" },
    media: [
      {
        kind: "video",
        poster: "https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg",
        sources: ["blob:https://x.com/abc"],
      },
      { kind: "image", sources: ["https://pbs.twimg.com/media/a.jpg?name=orig"] },
      { kind: "video", poster: "blob:https://x.com/def", sources: ["blob:https://x.com/def"] },
    ],
    site: "x",
    text: "A springy tab bar",
    url: "https://x.com/ana/status/1",
  });

  assert.deepEqual(post.author, { name: "Ana", url: "" });
  assert.deepEqual(post.media, [
    {
      kind: "video",
      poster: "https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg",
      sources: [],
    },
    { kind: "image", poster: null, sources: ["https://pbs.twimg.com/media/a.jpg?name=orig"] },
  ]);
  assert.deepEqual(post.meta, {});
  assert.equal(post.title, "");
});

test("an author with no name is no author", () => {
  const post = capturedPostSchema.parse({
    author: { name: "", url: "https://x.com/ana" },
    site: "page",
    url: "https://example.com",
  });

  assert.equal(post.author, null);
});

test("an oversized capture is trimmed to fit, never refused", () => {
  const long = `https://cdn.example.com/${"a".repeat(2100)}.jpg`;

  const post = capturedPostSchema.parse({
    author: { name: "A".repeat(120), url: `https://example.com/${"b".repeat(600)}` },
    media: [{ kind: "image", sources: [long, "https://cdn.example.com/ok.jpg"] }],
    meta: { [`og:${"k".repeat(80)}`]: "dropped", "og:title": "t".repeat(1500) },
    site: "page",
    text: "x".repeat(5000),
    title: "y".repeat(300),
    url: "https://example.com",
  });

  assert.equal(post.author?.name.length, 80);
  assert.equal(post.author?.url, "");
  assert.deepEqual(post.media[0]?.sources, ["https://cdn.example.com/ok.jpg"]);
  assert.deepEqual(Object.keys(post.meta), ["og:title"]);
  assert.equal(post.meta["og:title"]?.length, 1000);
  assert.equal(post.text.length, 4000);
  assert.equal(post.title.length, 200);
});
