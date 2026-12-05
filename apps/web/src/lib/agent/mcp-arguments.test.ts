import assert from "node:assert/strict";
import { test } from "node:test";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { McpRegistrar, mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { z } from "zod";

import { refuseUnknownArguments } from "./mcp-arguments.ts";

const ran: unknown[] = [];

const router = {
  echo: os
    .meta(mcp.tool({ description: "Echo the slug." }))
    .input(z.object({ limit: z.number().optional(), slug: z.string() }))
    .handler(({ input }) => {
      ran.push(input);

      return input;
    }),
  loose: os
    .meta(mcp.tool({ description: "Takes any key." }))
    .input(z.looseObject({ slug: z.string() }))
    .handler(({ input }) => input),
  ping: os.meta(mcp.tool({ description: "Takes nothing." })).handler(() => "pong"),
};

const registrar = new McpRegistrar(router, { clientInterceptors: [refuseUnknownArguments] });

const handler = createMcpHandler(async () => {
  const server = new McpServer({ name: "test", version: "1.0.0" });
  await registrar.register(server);

  return server;
});

const callResult = z.object({
  result: z.object({
    content: z.array(z.object({ text: z.string() })),
    isError: z.boolean().optional(),
  }),
});

const callTool = async (name: string, args: Record<string, boolean | number | string>) => {
  const response = await handler.fetch(
    new Request("https://uicapsule.test/mcp", {
      body: JSON.stringify({
        id: 1,
        jsonrpc: "2.0",
        method: "tools/call",
        params: { arguments: args, name },
      }),
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": "2025-06-18",
      },
      method: "POST",
    }),
  );

  const text = await response.text();

  const json = text.startsWith("{")
    ? text
    : text
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice("data:".length))
        .join("");

  const { result } = callResult.parse(JSON.parse(json));

  return { isError: result.isError === true, text: result.content[0]?.text ?? "" };
};

test("runs a call whose arguments the tool takes", async () => {
  const called = await callTool("echo", { slug: "card-stack" });

  assert.equal(called.isError, false);
  assert.match(called.text, /card-stack/u);
});

test("refuses an unknown argument beside valid ones, before the handler runs", async () => {
  ran.length = 0;

  const called = await callTool("echo", { idea_id: "abc", slug: "card-stack" });

  assert.equal(called.isError, true);
  assert.match(
    called.text,
    /Unknown argument \\"idea_id\\": this tool takes limit, slug\. Nothing ran\./u,
  );
  assert.deepEqual(ran, []);
});

test("refuses any argument to a tool that takes none", async () => {
  const called = await callTool("ping", { verbose: true });

  assert.equal(called.isError, true);
  assert.match(called.text, /this tool takes no arguments/u);
});

test("leaves a schema that takes any key to the procedure", async () => {
  const called = await callTool("loose", { extra: 1, slug: "card-stack" });

  assert.equal(called.isError, false);
});
