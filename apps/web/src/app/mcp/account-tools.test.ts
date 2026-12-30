import assert from "node:assert/strict";
import { test } from "node:test";
import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";
import { z } from "zod";

import { signInOptional, signInRequired } from "#/lib/agent/mcp-sign-in.ts";
import { MCP_OPEN_TOOLS, MCP_TOOLS } from "#/lib/agent/mcp-tools.ts";

import { accountTools, callsAccountTool } from "./account-tools.ts";
import { reportTools } from "./report-tools.ts";

type JsonRpc =
  | { method: string; params?: { arguments?: Record<string, boolean | string>; name: string } }
  | JsonRpc[];

const post = (body: JsonRpc) =>
  new Request("https://uicapsule.test/mcp", { body: JSON.stringify(body), method: "POST" });

const call = (name: string, input?: Record<string, boolean | string>) => ({
  id: 1,
  jsonrpc: "2.0",
  method: "tools/call",
  params: { arguments: input, name },
});

const open = new Set<string>(MCP_OPEN_TOOLS);

const accountOnly = (names: readonly string[]) =>
  names.filter((name) => !open.has(name)).toSorted();

test("the account tools are the ones the tool index names beyond the open ones", () => {
  assert.deepEqual(
    Object.keys(accountTools(null)).toSorted(),
    accountOnly(Object.values(MCP_TOOLS).flat()),
  );
});

test("a call to an account tool, alone or in a batch, asks for a token", async () => {
  assert.equal(
    await callsAccountTool(post(call("get_ui_upload_urls", { for: "component", slug: "dial" }))),
    true,
  );
  assert.equal(await callsAccountTool(post([call("search_ui"), call("save_ui")])), true);
});

test("a read of the user's own references asks for a token, and of a public one does not", async () => {
  const reads = async (id: string, isPublic: boolean) =>
    await callsAccountTool(
      post(call("get_ui_details", { id })),
      async () => await Promise.resolve(isPublic),
    );

  assert.equal(await reads("ref_0123456789abcdef", false), true);
  assert.equal(await reads("0123456789abcdef", false), true);
  assert.equal(await reads("ref_0123456789abcdef", true), false);
  assert.equal(await callsAccountTool(post(call("search_ui", { mineOnly: true }))), true);
});

test("everything else stays anonymous", async () => {
  assert.equal(await callsAccountTool(post(call("search_ui"))), false);
  assert.equal(await callsAccountTool(post(call("search_ui", { kind: "capture" }))), false);
  assert.equal(await callsAccountTool(post(call("get_ui_details", { id: "card-stack" }))), false);
  assert.equal(await callsAccountTool(post(call("get_ui_details", { id: "@maker/dial" }))), false);
  assert.equal(await callsAccountTool(post(call("report_issue"))), false);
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
  result: z.object({
    tools: z.array(z.object({ _meta: z.unknown(), annotations: z.unknown(), name: z.string() })),
  }),
});

type McpRouter = ConstructorParameters<typeof McpRegistrar>[0];

const statedHints = z.object({
  destructiveHint: z.boolean(),
  openWorldHint: z.boolean(),
  readOnlyHint: z.boolean(),
});

const listTools = async (tools: McpRouter = accountTools(null)) => {
  const registrar = new McpRegistrar(tools);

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

test("every account tool says it needs sign-in", async () => {
  for (const { _meta, name } of await listTools()) {
    assert.deepEqual(_meta, signInRequired, `${name} does not say it needs sign-in`);
  }
});

test("the tool index groups the account tools by whether they only read", async () => {
  const tools = await listTools();

  const reading = (readOnly: boolean) =>
    tools
      .filter(({ annotations }) => statedHints.parse(annotations).readOnlyHint === readOnly)
      .map(({ name }) => name)
      .toSorted();

  assert.deepEqual(reading(true), accountOnly([...MCP_TOOLS.interactive, ...MCP_TOOLS.readOnly]));
  assert.deepEqual(reading(false), accountOnly(MCP_TOOLS.write));
});

test("the tools that overwrite, delete or revoke say so, and so do the ones that reach the public web", async () => {
  const tools = await listTools();

  const stating = (hint: keyof z.infer<typeof statedHints>) =>
    tools
      .filter(({ annotations }) => statedHints.parse(annotations)[hint])
      .map(({ name }) => name)
      .toSorted();

  assert.deepEqual(stating("destructiveHint"), ["delete_ui", "publish_ui", "update_ui"]);
  assert.deepEqual(stating("openWorldHint"), [
    "build_ui",
    "delete_ui",
    "publish_ui",
    "save_ui",
    "update_ui",
  ]);
});

test("reporting a problem is open to anyone, and says it writes where anyone can read", async () => {
  const [tool, ...rest] = await listTools(reportTools({ client: "test", signedIn: false }));

  assert.equal(rest.length, 0);
  assert.equal(tool?.name, "report_issue");
  assert.deepEqual(tool._meta, signInOptional);
  assert.deepEqual(statedHints.parse(tool.annotations), {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: false,
  });
});
