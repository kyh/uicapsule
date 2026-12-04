import assert from "node:assert/strict";
import { test } from "node:test";

import { accountTools, callsAccountTool } from "./account-tools.ts";

type JsonRpc = { method: string; params?: { name: string } } | JsonRpc[];

const post = (body: JsonRpc) =>
  new Request("https://uicapsule.test/mcp", { body: JSON.stringify(body), method: "POST" });

const call = (name: string) => ({ id: 1, jsonrpc: "2.0", method: "tools/call", params: { name } });

test("every publishing and idea tool is an account tool", () => {
  assert.deepEqual(Object.keys(accountTools(null)).toSorted(), [
    "build_idea",
    "delete_idea",
    "get_idea",
    "get_upload_urls",
    "list_ideas",
    "list_my_components",
    "publish_component",
    "save_idea",
    "set_component_visibility",
    "start_idea",
    "start_publish",
    "unpublish_component",
  ]);
});

test("a call to an account tool, alone or in a batch, asks for a token", async () => {
  assert.equal(await callsAccountTool(post(call("start_publish"))), true);
  assert.equal(await callsAccountTool(post([call("search_components"), call("save_idea")])), true);
});

test("everything else stays anonymous", async () => {
  assert.equal(await callsAccountTool(post(call("search_components"))), false);
  assert.equal(await callsAccountTool(post({ method: "tools/list" })), false);
  assert.equal(await callsAccountTool(new Request("https://uicapsule.test/mcp")), false);
  assert.equal(
    await callsAccountTool(
      new Request("https://uicapsule.test/mcp", { body: "{", method: "POST" }),
    ),
    false,
  );
});
