import assert from "node:assert/strict";
import { test } from "node:test";

import { siteConfig } from "#/lib/site-config.ts";
import { componentAgentPrompt } from "./mcp-install-prompt.ts";

test("a component prompt installs from the registry, points at the demo and asks for real use", () => {
  const prompt = componentAgentPrompt({ name: "Volume Knob", slug: "volume-knob" });

  assert.match(prompt, /^Add the Volume Knob component from UICapsule/u);
  assert.ok(prompt.includes(`npx shadcn@latest add ${siteConfig.url}/r/volume-knob.json`));
  assert.ok(prompt.includes("uicapsule/volume-knob/preview.tsx"));
  assert.ok(prompt.includes(`${siteConfig.url}/ui/volume-knob`));
  assert.match(prompt, /get_ui_details with id "volume-knob"/u);
});
