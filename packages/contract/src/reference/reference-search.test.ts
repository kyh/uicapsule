import assert from "node:assert/strict";
import { test } from "node:test";

import { referenceFieldsSchema, referenceTagsSchema, splitTags } from "./reference-schema.ts";
import { matchReferences, tagCounts } from "./reference-search.ts";

const reference = (
  name: string,
  extra: Partial<Parameters<typeof matchReferences>[0][number]> = {},
) => ({
  author: null,
  description: "",
  links: [],
  name,
  source: null,
  tags: [],
  ...extra,
});

const names = (result: { references: { name: string }[] }) =>
  result.references.map((entry) => entry.name);

test("tags are lowercased, dashed and de-duplicated", () => {
  assert.deepEqual(referenceTagsSchema.parse(["Onboarding Flow", "onboarding-flow", " Hover "]), [
    "onboarding-flow",
    "hover",
  ]);
  assert.ok(!referenceTagsSchema.safeParse(["!!"]).success);
  assert.ok(!referenceTagsSchema.safeParse(Array.from({ length: 11 }, (_, i) => `t${i}`)).success);
  assert.deepEqual(splitTags("hover, scroll\nmenus,,"), ["hover", "scroll", "menus"]);
});

test("a reference's fields default to no tags and drop an empty author", () => {
  const parsed = referenceFieldsSchema.parse({
    author: { name: "", url: "" },
    description: "",
    links: [],
    name: "Picker",
  });

  assert.deepEqual(parsed.tags, []);
  assert.equal(parsed.author, undefined);
  assert.ok(
    !referenceFieldsSchema.safeParse({
      author: { name: "Ana", url: "not a url" },
      description: "",
      links: [],
      name: "Picker",
    }).success,
  );
});

test("search ranks by words matched, then by where they matched", () => {
  const all = [
    reference("Date picker", { description: "scroll wheel" }),
    reference("Scroll reveal", { tags: ["scroll"] }),
    reference("Card stack", { author: { name: "Emil Kowalski" } }),
    reference("Toast", { source: { url: "https://www.sonner.dev/demo" } }),
  ];

  assert.deepEqual(names(matchReferences(all, { limit: 10, query: "scroll" })), [
    "Scroll reveal",
    "Date picker",
  ]);
  assert.deepEqual(names(matchReferences(all, { limit: 10, query: "date scroll" })), [
    "Date picker",
    "Scroll reveal",
  ]);
  assert.deepEqual(names(matchReferences(all, { limit: 10, query: "emil" })), ["Card stack"]);
  assert.deepEqual(names(matchReferences(all, { limit: 10, query: "sonner" })), ["Toast"]);
  assert.equal(matchReferences(all, { limit: 10, query: "nothing" }).total, 0);
});

test("tags filter, and no query keeps the order", () => {
  const all = [
    reference("A", { tags: ["hover", "cards"] }),
    reference("B", { tags: ["hover"] }),
    reference("C"),
  ];

  assert.deepEqual(names(matchReferences(all, { limit: 10, tags: ["Hover"] })), ["A", "B"]);
  assert.deepEqual(names(matchReferences(all, { limit: 10, tags: ["hover", "cards"] })), ["A"]);
  assert.deepEqual(names(matchReferences(all, { limit: 2 })), ["A", "B"]);
  assert.equal(matchReferences(all, { limit: 2 }).total, 3);
  assert.deepEqual(tagCounts(all), [
    { count: 2, tag: "hover" },
    { count: 1, tag: "cards" },
  ]);
});
