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
});

const readyBuild = (slug: string) => ({
  builder: "agent" as const,
  component: { name: slug, slug },
  createdAt: new Date(2026, 0, 1),
  id: `build-${slug}`,
  pullRequestUrl: null,
  status: "ready" as const,
  target: "account" as const,
});

const builtInto = (id: string, day: number, ...slugs: string[]) => ({
  ...reference(id, day),
  builds: slugs.map(readyBuild),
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

test("a reference built twice folds into both of its components", () => {
  const items = feedItems(
    [component("dial", 5), component("knob", 4)],
    [builtInto("sketch", 3, "dial", "knob")],
  );

  assert.deepEqual(names(items), ["dial", "knob"]);
  assert.deepEqual(
    items.map((item) => item.reference?.id),
    ["sketch", "sketch"],
  );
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
