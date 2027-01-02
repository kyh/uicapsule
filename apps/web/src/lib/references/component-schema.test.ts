import assert from "node:assert/strict";
import { test } from "node:test";

import { componentMetaSchema } from "./component-schema.ts";

const remote = (iframeUrl: string) => ({
  addedAt: "2026-01-01",
  description: "Remote.",
  iframeUrl,
  name: "Remote",
  sourceUrl: "https://github.com/kyh/kyh.io",
  tags: ["effects"],
  type: "remote",
});

test("a remote component embeds only an allowlisted https host", () => {
  assert.ok(componentMetaSchema.safeParse(remote("https://covid-19.kyh.io")).success);
  assert.ok(!componentMetaSchema.safeParse(remote("http://covid-19.kyh.io")).success);
  assert.ok(!componentMetaSchema.safeParse(remote("https://evil.example")).success);
  assert.ok(!componentMetaSchema.safeParse(remote("https://kyh.io.evil.example")).success);
});

const showcase = (item: string, address: string) =>
  componentMetaSchema.safeParse({
    addedAt: "2026-01-01",
    description: "Local.",
    name: "Local",
    tags: ["effects"],
    upstream: { item, registries: { ui: address }, url: "https://ada.example/ui" },
  }).success;

test("an upstream component forwards to any kind of shadcn registry, and nothing else", () => {
  assert.ok(showcase("ui/knob", "ada/ui"));
  assert.ok(showcase("ui/knob", "@ada"));
  assert.ok(showcase("ui/knob", "https://ada.example/r/{name}.json"));
  assert.ok(!showcase("ui/knob", "https://ada.example/r/knob.json"));
  assert.ok(!showcase("ui/knob", "http://ada.example/r/{name}.json"));
  assert.ok(!showcase("ui/knob", "ada"));
});

test("an upstream component's example item comes from one of its registries", () => {
  assert.ok(!showcase("other/knob", "ada/ui"));
  assert.ok(!showcase("ui", "ada/ui"));
});

const builtOn = (repository: string, roots: string[]) =>
  componentMetaSchema.safeParse({
    addedAt: "2026-01-01",
    builtOn: { repository, roots },
    description: "Local.",
    name: "Local",
    tags: ["effects"],
  }).success;

test("a component is built on a GitHub repository, from folders under its src", () => {
  assert.ok(builtOn("ada/ui", ["src/registry/bases/base", "src"]));
  assert.ok(!builtOn("ada/ui", []));
  assert.ok(!builtOn("ada/ui", ["src/../.."]));
  assert.ok(!builtOn("ada/..", ["src"]));
  assert.ok(!builtOn("https://ada.example/ui", ["src"]));
});
