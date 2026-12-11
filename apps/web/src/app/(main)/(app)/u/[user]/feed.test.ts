import assert from "node:assert/strict";
import { test } from "node:test";

import { cardHeight, feedItems, mediaRatio } from "./feed.ts";

const component = (slug: string, day: number) => ({
  build: "0123456789abcdef",
  createdAt: new Date(2026, 0, day),
  description: "",
  handle: "kai",
  name: slug,
  path: `/u/kai/${slug}`,
  previewUrl: `https://example.com/${slug}`,
  slug,
  tags: [],
  updatedAt: new Date(2026, 0, 31),
  visibility: "public" as const,
});

const reference = (id: string, day: number, ratio: number | null = null) => ({
  author: null,
  build: null,
  createdAt: new Date(2026, 0, day),
  description: "",
  files:
    ratio === null ? [] : [{ contentType: "image/png", name: "a.png", url: "https://x.test/a" }],
  status: "ready" as const,
  id,
  links: [],
  name: id,
  ratio,
  source: null,
  tags: [],
});

const builtInto = (id: string, day: number, slug: string) => ({
  ...reference(id, day),
  build: {
    builder: "agent" as const,
    component: { name: slug, slug },
    pullRequestUrl: null,
    status: "built" as const,
    target: "account" as const,
  },
  tags: ["spring"],
});

const names = (items: { name: string }[]) => items.map((item) => item.name);

test("components and references share one feed, newest first", () => {
  const items = feedItems([component("a", 4), component("c", 2)], [reference("b", 3)]);

  assert.deepEqual(names(items), ["a", "b", "c"]);
});

test("a built reference and its component are one item, with the tags of both", () => {
  const [item, ...rest] = feedItems(
    [{ ...component("player", 4), tags: ["audio"] }],
    [builtInto("sketch", 3, "player")],
  );

  assert.equal(item?.name, "player");
  assert.deepEqual(item.tags, ["audio", "spring"]);
  assert.deepEqual(rest, []);
});

test("a built reference stays when its component is gone or another reference stands for it", () => {
  const references = [builtInto("second", 3, "player"), builtInto("first", 2, "player")];

  assert.deepEqual(names(feedItems([component("player", 4)], references)), ["player", "first"]);
  assert.deepEqual(names(feedItems([], references)), ["second", "first"]);
});

test("a capture's card is taller the taller its picked element, and shortest with none", () => {
  const heights = feedItems(
    [],
    [reference("tall", 3, 0.6), reference("wide", 2, 3), reference("none", 1)],
  ).map(cardHeight);

  assert.deepEqual(
    heights,
    heights.toSorted((a, b) => b - a),
  );
});

test("extreme and unknown media ratios are bounded", () => {
  assert.equal(mediaRatio(20), 3);
  assert.equal(mediaRatio(0.1), 0.6);
  assert.equal(mediaRatio(null), mediaRatio(Number.NaN));
});
