import assert from "node:assert/strict";
import { test } from "node:test";

import { siteConfig } from "#/lib/site-config.ts";
import type { ContentComponentSummary } from "#/lib/content/content-schema.ts";
import { componentAgentPrompt } from "./mcp-install-prompt.ts";

const knob = {
  addedAt: "2026-01-01",
  description: "A dial.",
  name: "Volume Knob",
  slug: "volume-knob",
  tags: ["controls"],
  type: "local",
} satisfies ContentComponentSummary;

test("a component prompt installs from the registry, points at the demo and asks for real use", () => {
  const prompt = componentAgentPrompt(knob);

  assert.match(prompt, /^Add the Volume Knob component from UICapsule/u);
  assert.ok(prompt.includes(`npx shadcn@latest add ${siteConfig.url}/r/volume-knob.json`));
  assert.ok(prompt.includes("uicapsule/volume-knob/preview.tsx"));
  assert.ok(prompt.includes(`${siteConfig.url}/ui/volume-knob`));
  assert.match(prompt, /get_ui_details with id "volume-knob"/u);
});

test("an upstream component's prompt lists and installs its items through us, never our showcase", () => {
  const prompt = componentAgentPrompt({
    ...knob,
    upstream: { item: "ui/knob", registries: { ui: "ada/ui" }, url: "https://ada.example/ui" },
  });

  assert.ok(prompt.includes(`npx shadcn@latest add ${siteConfig.url}/r/volume-knob/ui/knob.json`));
  assert.ok(
    prompt.includes(
      `npx shadcn@latest list ${siteConfig.url}/r/volume-knob/<registry>/registry.json`,
    ),
  );
  assert.ok(!prompt.includes("/r/volume-knob.json"));
});
