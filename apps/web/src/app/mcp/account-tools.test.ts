import assert from "node:assert/strict";
import { test } from "node:test";
import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";
import { z } from "zod";

import { accountTools, callsAccountTool } from "./account-tools.ts";

type JsonRpc =
  | { method: string; params?: { arguments?: Record<string, string>; name: string } }
  | JsonRpc[];

const post = (body: JsonRpc) =>
  new Request("https://uicapsule.test/mcp", { body: JSON.stringify(body), method: "POST" });

const call = (name: string, input?: Record<string, string>) => ({
  id: 1,
  jsonrpc: "2.0",
  method: "tools/call",
  params: { arguments: input, name },
});

test("every publishing and reference tool is an account tool", () => {
  assert.deepEqual(Object.keys(accountTools(null)).toSorted(), [
    "build_reference",
    "delete_reference",
    "get_upload_urls",
    "list_my_components",
    "publish_component",
    "save_reference",
    "set_component_visibility",
    "unpublish_component",
    "update_reference",
  ]);
});

test("a call to an account tool, alone or in a batch, asks for a token", async () => {
  assert.equal(
    await callsAccountTool(post(call("get_upload_urls", { for: "component", slug: "dial" }))),
    true,
  );
  assert.equal(await callsAccountTool(post([call("search_ui"), call("save_reference")])), true);
});

test("a read of the user's own references asks for a token", async () => {
  assert.equal(
    await callsAccountTool(post(call("get_ui_details", { id: "ref_0123456789abcdef" }))),
    true,
  );
  assert.equal(
    await callsAccountTool(post(call("get_ui_details", { id: "0123456789abcdef" }))),
    true,
  );
  assert.equal(await callsAccountTool(post(call("search_ui", { kind: "reference" }))), true);
});

test("everything else stays anonymous", async () => {
  assert.equal(await callsAccountTool(post(call("search_ui"))), false);
  assert.equal(await callsAccountTool(post(call("search_ui", { kind: "component" }))), false);
  assert.equal(await callsAccountTool(post(call("get_ui_details", { id: "card-stack" }))), false);
  assert.equal(await callsAccountTool(post(call("get_ui_details", { id: "@maker/dial" }))), false);
  assert.equal(await callsAccountTool(post({ method: "tools/list" })), false);
  assert.equal(await callsAccountTool(new Request("https://uicapsule.test/mcp")), false);
  assert.equal(
    await callsAccountTool(
      new Request("https://uicapsule.test/mcp", { body: "{", method: "POST" }),
    ),
    false,
  );
});

const listed = z.object({
  result: z.object({ tools: z.array(z.object({ annotations: z.unknown(), name: z.string() })) }),
});

const statedHints = z.object({
  destructiveHint: z.boolean(),
  openWorldHint: z.boolean(),
  readOnlyHint: z.boolean(),
});

const listTools = async () => {
  const registrar = new McpRegistrar(accountTools(null));

  const handler = createMcpHandler(async () => {
    const server = new McpServer({ name: "test", version: "1.0.0" });

    await registrar.register(server);

    return server;
  });

  const response = await handler.fetch(
    new Request("https://uicapsule.test/mcp", {
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "tools/list" }),
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
      },
      method: "POST",
    }),
  );

  const body = await response.text();
  const data = body.split("\n").find((line) => line.startsWith("data:")) ?? "";

  return listed.parse(JSON.parse(data.slice("data:".length))).result.tools;
};

test("every account tool states whether it reads, destroys and reaches outside", async () => {
  const tools = await listTools();

  assert.equal(tools.length, Object.keys(accountTools(null)).length);

  for (const { annotations, name } of tools) {
    assert.equal(statedHints.safeParse(annotations).success, true, `${name} leaves a hint unset`);
  }
});

test("the tools that overwrite, delete or revoke say so, and so do the ones that reach the public web", async () => {
  const tools = await listTools();

  const stating = (hint: keyof z.infer<typeof statedHints>) =>
    tools
      .filter(({ annotations }) => statedHints.parse(annotations)[hint])
      .map(({ name }) => name)
      .toSorted();

  assert.deepEqual(stating("destructiveHint"), [
    "delete_reference",
    "publish_component",
    "set_component_visibility",
    "unpublish_component",
    "update_reference",
  ]);
  assert.deepEqual(stating("openWorldHint"), [
    "build_reference",
    "publish_component",
    "save_reference",
    "set_component_visibility",
  ]);
});
