import assert from "node:assert/strict";
import { test } from "node:test";

import { mcpInspectPrompt } from "./inspect-prompt.ts";

test("an inspect prompt names the component, the pick and each mark", () => {
  const prompt = mcpInspectPrompt({
    name: "Popup Book",
    pick: {
      marks: [
        { kind: "text", target: "span.label", text: "make it bouncier" },
        { kind: "arrow", target: "div.card", text: "" },
        { kind: "pen", target: null, text: "" },
        { kind: "text", target: "p", text: "  " },
        { kind: "text", target: null, text: 'say "hi"' },
      ],
      selection: {
        height: 40,
        kind: "element",
        label: "button.trigger",
        selector: "#root > div > button",
        text: "Open",
        width: 120,
      },
    },
    siteUrl: "https://www.uicapsule.com",
    slug: "popup-book",
  });

  assert.match(prompt, /get_component on the uicapsule MCP server with slug "popup-book"/u);
  assert.match(
    prompt,
    /- The element `button\.trigger` \(`#root > div > button`\), 120×40, text "Open"/u,
  );
  assert.match(prompt, /- A note on `span\.label`: "make it bouncier"/u);
  assert.match(prompt, /- A note: "say \\"hi\\""/u);
  assert.match(prompt, /- An arrow pointing at `div\.card`/u);
  assert.match(prompt, /- A pen mark\n/u);
  assert.doesNotMatch(prompt, /`p`/u);
});

test("an inspect prompt without marks describes only the pick", () => {
  const visible = mcpInspectPrompt({
    name: "Popup Book",
    pick: { marks: [], selection: { kind: "visible" } },
    siteUrl: "https://www.uicapsule.com",
    slug: "popup-book",
  });

  const area = mcpInspectPrompt({
    name: "Popup Book",
    pick: { marks: [], selection: { height: 30, kind: "area", target: "div.card", width: 60 } },
    siteUrl: "https://www.uicapsule.com",
    slug: "popup-book",
  });

  assert.match(visible, /- The whole preview\n/u);
  assert.doesNotMatch(visible, /What I marked/u);
  assert.match(area, /- A 60×30 area around `div\.card`/u);
});

test("an inspect prompt leaves out what the pick lacks", () => {
  const bare = mcpInspectPrompt({
    name: "Popup Book",
    pick: {
      marks: [],
      selection: { height: 4, kind: "element", label: "hr", selector: "", text: "", width: 8 },
    },
    siteUrl: "https://www.uicapsule.com",
    slug: "popup-book",
  });

  const loose = mcpInspectPrompt({
    name: "Popup Book",
    pick: { marks: [], selection: { height: 30, kind: "area", target: null, width: 60 } },
    siteUrl: "https://www.uicapsule.com",
    slug: "popup-book",
  });

  assert.match(bare, /- The element `hr`, 8×4\n/u);
  assert.match(loose, /- A 60×30 area\n/u);
});
