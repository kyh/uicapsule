import assert from "node:assert/strict";
import { test } from "node:test";

import { cardHeight, feedItems, mediaRatio, publicFeedItems } from "./feed.ts";

const component = (slug: string, day: number, ...references: string[]) => ({
  createdAt: new Date(2026, 0, day),
  description: "",
  handle: "kai",
  name: slug,
  path: `/u/kai/${slug}`,
  previewUrl: `https://example.com/${slug}`,
  references: references.map((id) => ({ id, name: id })),
  slug,
  tags: [],
  updatedAt: new Date(2026, 0, 31),
  visibility: "public" as const,
});

const reference = (id: string, day: number, ratio: number | null = null) => ({
  author: null,
  builds: [],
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
  visibility: "private" as const,
  visualDescription: null,
  visualTags: [],
});

const tagged = (id: string, day: number) => ({ ...reference(id, day), tags: ["spring"] });

const names = (items: { name: string }[]) => items.map((item) => item.name);

test("components and references share one feed, newest first", () => {
  const items = feedItems([component("a", 4), component("c", 2)], [reference("b", 3)]);

  assert.deepEqual(names(items), ["a", "b", "c"]);
});

test("a built reference and its component are one item, with the tags of both", () => {
  const [item, ...rest] = feedItems(
    [{ ...component("player", 4, "sketch"), tags: ["audio"] }],
    [tagged("sketch", 3)],
  );

  assert.equal(item?.name, "player");
  assert.deepEqual(item.tags, ["audio", "spring"]);
  assert.deepEqual(rest, []);
});

test("a built reference stays when its component is gone or another reference stands for it", () => {
  const references = [tagged("second", 3), tagged("first", 2)];

  assert.deepEqual(names(feedItems([component("player", 4, "first", "second")], references)), [
    "player",
    "first",
  ]);
  assert.deepEqual(names(feedItems([], references)), ["second", "first"]);
});

test("a reference built twice folds into both of its components", () => {
  const items = feedItems(
    [component("dial", 5, "sketch"), component("knob", 4, "sketch")],
    [tagged("sketch", 3)],
  );

  assert.deepEqual(names(items), ["dial", "knob"]);
  assert.deepEqual(
    items.map((item) => item.reference?.id),
    ["sketch", "sketch"],
  );
});

test("a visitor sees a public reference beside the component built from it", () => {
  const items = publicFeedItems([component("dial", 5, "sketch")], [tagged("sketch", 3)]);

  assert.deepEqual(names(items), ["dial", "sketch"]);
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
