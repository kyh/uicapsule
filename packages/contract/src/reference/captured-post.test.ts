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
