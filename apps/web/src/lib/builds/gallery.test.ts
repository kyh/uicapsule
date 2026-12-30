import assert from "node:assert/strict";
import { test } from "node:test";

import {
  filterValues,
  galleryParams,
  includedTags,
  parseGalleryFilter,
  searchOf,
  withFilter,
  withSearch,
} from "./gallery-filters.ts";
import { countFilters, DEFAULT_GALLERY_FILTER, filterGallery, mixBatches } from "./gallery.ts";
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
  const filter = withFilter(
    withFilter(DEFAULT_GALLERY_FILTER, "element", ["effects", "controls"]),
    "style",
    ["minimal"],
  );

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

const added = (addedAt: string, slugs: string[], featured: string[] = []) =>
  slugs.map((slug) => ({ addedAt, featured: featured.includes(slug), slug }));

const mixed = (items: ReturnType<typeof added>) =>
  mixBatches(items)
    .map((item) => item.slug)
    .join("");

test("a big day leads with its featured components and spreads the rest through older ones", () => {
  const older = added("2026-01-01", ["1", "2", "3", "4", "5"]);
  const batch = added("2026-02-01", ["a", "b", "c", "d", "e", "f", "g"], ["b", "e"]);

  assert.equal(mixed([...batch, ...older]), "be12a34c5dfg");
});

test("small days stay newest first, above an earlier mixed batch", () => {
  const older = added("2026-01-01", ["1", "2"]);
  const batch = added("2026-02-01", ["a", "b", "c", "d", "e", "f", "g"], ["g"]);

  assert.equal(mixed([...added("2026-03-01", ["x"]), ...batch, ...older]), "xg12abcdef");
  assert.equal(mixed([...added("2026-03-01", ["x", "y"], ["y"]), ...older]), "xy12");
});

test("each axis is counted against the other axis' selection", () => {
  const counts = countFilters(cards, withFilter(DEFAULT_GALLERY_FILTER, "style", ["minimal"]));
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
  assert.deepEqual(searchOf(filter), {
    colors: ["#ee4545", "#3478f6"],
    image: "k3x9",
    mode: "standard",
    query: "rotary dial",
  });
  assert.equal(
    galleryParams(filter).toString(),
    "q=rotary+dial&color=ee4545%2C3478f6&image=k3x9&style=minimal",
  );
});

test("AI mode rides in the URL only while there is something to rank", () => {
  const params = new URLSearchParams("q=springy+toggle&mode=ai&style=minimal");
  const filter = parseGalleryFilter((key) => params.get(key));

  assert.equal(searchOf(filter).mode, "ai");
  assert.equal(galleryParams(filter).toString(), "q=springy+toggle&mode=ai&style=minimal");
  assert.equal(galleryParams(withFilter(filter, "q", [])).toString(), "style=minimal");
  assert.equal(parseGalleryFilter((key) => (key === "mode" ? "bogus" : null)).mode, "standard");

  const applied = withSearch(DEFAULT_GALLERY_FILTER, {
    colors: [],
    image: "",
    mode: "ai",
    query: "dial",
    tags: [],
  });

  assert.equal(galleryParams(applied).toString(), "q=dial&mode=ai");
});

test("operators follow tablecn: plain values are implicit, others carry a prefix", () => {
  const params = new URLSearchParams("style=not.in.minimal,silly&element=in.controls");
  const filter = parseGalleryFilter((key) => params.get(key));
  assert.deepEqual(
    filter.filters.map(({ id, operator, value }) => ({ id, operator, value })),
    [
      { id: "element", operator: "inArray", value: ["controls"] },
      { id: "style", operator: "notInArray", value: ["minimal", "silly"] },
    ],
  );
  assert.equal(galleryParams(filter).toString(), "element=controls&style=not.in.minimal%2Csilly");
  assert.deepEqual(
    filterGallery(cards, filter).map((c) => c.slug),
    [],
  );
  assert.deepEqual(
    filterGallery(cards, withFilter(filter, "element", [])).map((c) => c.slug),
    ["oldest"],
  );
});

test("search tags land in their own groups and keep exclusions elsewhere", () => {
  const excluded = withFilter(DEFAULT_GALLERY_FILTER, "pattern", ["buttons"], "notInArray");

  const filter = withSearch(excluded, {
    colors: [],
    image: "",
    mode: "standard",
    query: "dial",
    tags: ["minimal", "controls", "bogus"],
  });

  assert.equal(
    galleryParams(filter).toString(),
    "q=dial&element=controls&pattern=not.in.buttons&style=minimal",
  );
  assert.deepEqual(includedTags(filter), ["controls", "minimal"]);
});

test("list values are trimmed, and exclusions never read as inclusions", () => {
  const params = new URLSearchParams("color=EE4545, 3478f6&style=not.in.minimal, silly");
  const filter = parseGalleryFilter((key) => params.get(key));

  assert.deepEqual(filterValues(filter, "color"), ["ee4545", "3478f6"]);
  assert.deepEqual(filterValues(filter, "style", "notInArray"), ["minimal", "silly"]);
  assert.deepEqual(filterValues(filter, "style", "inArray"), []);
  assert.equal(
    galleryParams(withFilter(filter, "style", ["silly"], "inArray")).get("style"),
    "silly",
  );
});

test("legacy topics never join an exclusion", () => {
  const params = new URLSearchParams("topic=ios&platform=not.in.web");
  const filter = parseGalleryFilter((key) => params.get(key));

  assert.deepEqual(filterValues(filter, "platform", "notInArray"), ["web"]);
});
