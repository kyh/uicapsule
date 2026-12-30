import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeTag } from "./reference-schema.ts";
import { discoverySlugs, searchableTags, sharedTagsOf } from "./shared-tags.ts";

test("a tag in anyone's words stands for the shared one, and a tag of their own for none", () => {
  assert.deepEqual(sharedTagsOf(["knob", "slider", "client-x", "springy"]), ["sliders", "spring"]);
});

test("a reference keeps its owner's tags as typed beside the shared ones", () => {
  assert.deepEqual(searchableTags(["knob", "client-x"], ["sliders", "metallic"]), [
    "knob",
    "client-x",
    "sliders",
    "metallic",
  ]);
});

test("every shared tag is spelled as a stored tag is, and stands for itself", () => {
  assert.deepEqual(discoverySlugs.map(normalizeTag), discoverySlugs);
  assert.deepEqual(sharedTagsOf(discoverySlugs), discoverySlugs);
});
