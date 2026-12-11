import assert from "node:assert/strict";
import { test } from "node:test";

import { filledValues } from "./reference-fill.ts";

const saved = {
  author: null,
  description: "",
  name: "Saved from x.com",
  post: null,
  tags: [],
};

const found = {
  author: { name: "Ana", url: "https://x.com/ana" },
  description: "A springy tab bar",
  files: ["media-1-poster.jpg", "media-1.mp4"],
  name: "Springy tab bar",
  post: {
    author: { name: "Ana", url: "https://x.com/ana" },
    media: [],
    meta: {},
    publishedAt: null,
    site: "x",
    text: "A springy tab bar",
    title: "A springy tab bar",
    url: "https://x.com/ana/status/1",
  },
  tags: ["tab-bar", "spring"],
};

test("the background step fills every field the save left as it was", () => {
  assert.deepEqual(filledValues(saved, saved, found), {
    author: found.author,
    description: found.description,
    files: found.files,
    name: found.name,
    post: found.post,
    tags: found.tags,
  });
});

test("an edit the owner made while it ran is kept", () => {
  const edited = { ...saved, description: "mine", name: "My name", tags: ["mine"] };
  const values = filledValues(edited, saved, found);

  assert.equal(values.name, undefined);
  assert.equal(values.description, undefined);
  assert.equal(values.tags, undefined);
  assert.deepEqual(values.files, found.files);
});

test("nothing found leaves the row alone, uploads included", () => {
  assert.deepEqual(
    filledValues(saved, saved, {
      author: null,
      description: "",
      files: null,
      name: "",
      post: null,
      tags: [],
    }),
    {},
  );
});
