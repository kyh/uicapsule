import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CLIENT_CAPABILITIES_META_KEY,
  CLIENT_INFO_META_KEY,
  McpServer,
  PROTOCOL_VERSION_META_KEY,
  createMcpHandler,
} from "@modelcontextprotocol/server";
import { McpRegistrar, mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { z } from "zod";

import { fixedLists } from "./mcp-capabilities.ts";

const MODERN = "2026-07-28";

const registrar = new McpRegistrar({
  ping: os.meta(mcp.tool({ description: "Takes nothing." })).handler(() => "pong"),
});

const handler = createMcpHandler(async () => {
  const server = new McpServer({ name: "test", version: "1.0.0" }, { capabilities: fixedLists });

  await registrar.register(server);
  server.registerResource("note", "note://one", { mimeType: "text/plain" }, () => ({
    contents: [{ mimeType: "text/plain", text: "one", uri: "note://one" }],
  }));

  return server;
});

const frame = z.union([
  z.object({
    method: z.string(),
    params: z.object({ notifications: z.record(z.string(), z.unknown()) }),
  }),
  z.object({ result: z.object({ resultType: z.string() }) }),
]);

const listen = async () => {
  const response = await handler.fetch(
    new Request("https://uicapsule.test/mcp", {
      body: JSON.stringify({
        id: 1,
        jsonrpc: "2.0",
        method: "subscriptions/listen",
        params: {
          _meta: {
            [CLIENT_CAPABILITIES_META_KEY]: {},
            [CLIENT_INFO_META_KEY]: { name: "test", version: "1.0.0" },
            [PROTOCOL_VERSION_META_KEY]: MODERN,
          },
          notifications: { resourcesListChanged: true, toolsListChanged: true },
        },
      }),
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-method": "subscriptions/listen",
        "mcp-protocol-version": MODERN,
      },
      method: "POST",
    }),
  );

  const text = await response.text();

  return text
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => frame.parse(JSON.parse(line.slice("data:".length))));
};

test("a listen stream is acknowledged with nothing to deliver, then closed", async () => {
  const [acknowledged, closed] = await listen();

  assert.deepEqual(acknowledged, {
    method: "notifications/subscriptions/acknowledged",
    params: { notifications: {} },
  });
  assert.deepEqual(closed, { result: { resultType: "complete" } });
});
