import assert from "node:assert/strict";
import { test } from "node:test";

import { galleryParams, parseGalleryFilter, selectedTags, withTags } from "./content-categories.ts";
import { countFilters, DEFAULT_GALLERY_FILTER, filterGallery } from "./gallery.ts";
import type { GalleryCard } from "./gallery.ts";

const card = (slug: string, tags: string[], featured = false) =>
  ({
    featured,
    isNew: false,
    name: slug,
    slug,
    tags,
  }) satisfies GalleryCard;

const cards = [
  card("newest", ["effects", "minimal"]),
  card("middle", ["controls", "minimal"], true),
  card("oldest", ["effects", "pixel-art"]),
];

test("selections OR within an axis and AND across axes", () => {
  const filter = {
    ...DEFAULT_GALLERY_FILTER,
    element: ["effects", "controls"],
    style: ["minimal"],
    view: "recent" as const,
  };

  assert.deepEqual(
    filterGallery(cards, filter).map((c) => c.slug),
    ["newest", "middle"],
  );
});

test("recommended floats featured cards and otherwise keeps newest-first", () => {
  const filter = { ...DEFAULT_GALLERY_FILTER, view: "recommended" as const };
  assert.deepEqual(
    filterGallery(cards, filter).map((c) => c.slug),
    ["middle", "newest", "oldest"],
  );
});

test("each axis is counted against the other axis' selection", () => {
  const counts = countFilters(cards, { ...DEFAULT_GALLERY_FILTER, style: ["minimal"] });
  assert.equal(counts.effects, 1);
  assert.equal(counts.controls, 1);
  assert.equal(counts["pixel-art"], 1);
});

test("filters round-trip through the URL in canonical form", () => {
  const parsed = parseGalleryFilter((key) =>
    new URLSearchParams("element=Effects,bogus,controls&view=recommended").get(key),
  );

  assert.equal(galleryParams(parsed).toString(), "view=recommended&element=controls%2Ceffects");
  assert.equal(galleryParams(DEFAULT_GALLERY_FILTER).toString(), "");
});

test("pattern and topic selections round-trip and intersect with style", () => {
  const params = new URLSearchParams("pattern=buttons,sliders&topic=ios&style=minimal");
  const filter = parseGalleryFilter((key) => params.get(key));
  assert.deepEqual(
    parseGalleryFilter((key) => galleryParams(filter).get(key)),
    filter,
  );

  const examples = [
    card("a", ["controls", "sliders", "ios", "minimal"]),
    card("b", ["controls", "buttons", "android", "minimal"]),
    card("c", ["controls", "buttons", "ios", "colorful"]),
  ];

  assert.deepEqual(
    filterGallery(examples, filter).map((item) => item.slug),
    ["a"],
  );
  assert.equal(countFilters(examples, filter).android, 1);
});

test("legacy topics migrate and all five discovery groups intersect", () => {
  const params = new URLSearchParams("topic=drag,ios&motion=spring&material=glass&technique=svg");
  const filter = parseGalleryFilter((key) => params.get(key));
  assert.equal(
    galleryParams(filter).toString(),
    "interaction=drag&motion=spring&material=glass&platform=ios&technique=svg",
  );
  const common = ["controls", "spring", "glass", "ios", "drag"];

  const examples = [
    card("a", [...common, "svg"]),
    card("b", [...common, "canvas"]),
    card("c", ["controls", "canvas"]),
  ];

  assert.deepEqual(
    filterGallery(examples, filter).map((item) => item.slug),
    ["a"],
  );
  assert.equal(countFilters(examples, filter).canvas, 1);
});

test("an applied search round-trips through the URL", () => {
  const params = new URLSearchParams(
    "q=+rotary+dial+&color=EE4545,bogus,3478f6&image=k3x9&style=minimal",
  );

  const filter = parseGalleryFilter((key) => params.get(key));
  assert.equal(filter.query, "rotary dial");
  assert.deepEqual(filter.colors, ["#ee4545", "#3478f6"]);
  assert.equal(filter.image, "k3x9");
  assert.equal(
    galleryParams(filter).toString(),
    "q=rotary+dial&color=ee4545%2C3478f6&image=k3x9&style=minimal",
  );
});

test("search tags land in their own groups", () => {
  const filter = withTags(DEFAULT_GALLERY_FILTER, ["minimal", "controls", "bogus"]);
  assert.deepEqual(filter.element, ["controls"]);
  assert.deepEqual(filter.style, ["minimal"]);
  assert.deepEqual(selectedTags(filter), ["controls", "minimal"]);
});
