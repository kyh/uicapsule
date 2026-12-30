import assert from "node:assert/strict";
import { test } from "node:test";

import { answerOf } from "./answer-of.ts";

test("a capture answers with the shared tags its owner's stand for and the model saw, so the gallery's filters keep it", () => {
  const answer = answerOf({
    id: "0123456789abcdef",
    kind: "public-capture",
    reference: {
      author: null,
      builds: [],
      createdAt: new Date("2026-12-30"),
      description: "",
      files: [],
      handle: "maker",
      id: "0123456789abcdef",
      links: [],
      name: "Volume",
      ratio: null,
      source: null,
      tags: ["knob", "client-x"],
      visualDescription: null,
      visualTags: ["metallic"],
    },
  });

  assert.deepEqual(answer.tags, ["knob", "client-x", "sliders", "metallic"]);
});
