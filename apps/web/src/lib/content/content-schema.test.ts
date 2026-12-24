import assert from "node:assert/strict";
import { test } from "node:test";

import { contentMetaSchema } from "./content-schema.ts";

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
  assert.ok(contentMetaSchema.safeParse(remote("https://covid-19.kyh.io")).success);
  assert.ok(!contentMetaSchema.safeParse(remote("http://covid-19.kyh.io")).success);
  assert.ok(!contentMetaSchema.safeParse(remote("https://evil.example")).success);
  assert.ok(!contentMetaSchema.safeParse(remote("https://kyh.io.evil.example")).success);
});

const showcase = (item: string) => ({
  addedAt: "2026-01-01",
  description: "Local.",
  name: "Local",
  tags: ["effects"],
  upstream: { item, registries: ["ada/ui"], url: "https://ada.example/ui" },
});

test("an upstream component's example item comes from one of its registries", () => {
  assert.ok(contentMetaSchema.safeParse(showcase("ada/ui/knob")).success);
  assert.ok(!contentMetaSchema.safeParse(showcase("bob/ui/knob")).success);
  assert.ok(!contentMetaSchema.safeParse(showcase("ada/ui")).success);
});
