import assert from "node:assert/strict";
import { test } from "node:test";
import type { z } from "zod";

import { fallbackResults } from "./fallback.ts";
import { searchInput } from "./query.ts";

import type { ContentComponentSummary } from "../content/content-schema.ts";

const component = (slug: string, name: string, type: "local" | "remote") =>
  (type === "local"
    ? { addedAt: "2026-01-01", description: "", name, slug, tags: [], type }
    : {
        addedAt: "2026-01-01",
        description: "",
        name,
        slug,
        iframeUrl: "https://example.com/embed",
        sourceUrl: "https://example.com",
        tags: [],
        type,
      }) satisfies ContentComponentSummary;

const all = [
  component("volume-knob", "Volume Knob", "local"),
  component("volume-slider", "Volume Slider", "remote"),
  component("card-stack", "Card Stack", "local"),
];

const input = (raw: z.input<typeof searchInput>) => searchInput.parse(raw);

test("ranks the gallery by its words", () => {
  assert.deepEqual(
    fallbackResults(all, input({ query: "volume" }))
      .map((r) => r.slug)
      .toSorted(),
    ["volume-knob", "volume-slider"],
  );
});

test("keeps to installable components when asked", () => {
  assert.deepEqual(
    fallbackResults(all, input({ installable: true, query: "volume" })).map((r) => r.slug),
    ["volume-knob"],
  );
});

test("pages with offset and limit", () => {
  const first = fallbackResults(all, input({ limit: 1 }));
  const second = fallbackResults(all, input({ limit: 1, offset: 1 }));

  assert.equal(first.length, 1);
  assert.equal(second.length, 1);
  assert.notEqual(first[0]?.slug, second[0]?.slug);
});

test("finds nothing for a visual search", () => {
  assert.deepEqual(fallbackResults(all, input({ colors: ["#ff0000"] })), []);
});
