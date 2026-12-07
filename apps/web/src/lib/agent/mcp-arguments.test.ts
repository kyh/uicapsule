import assert from "node:assert/strict";
import { test } from "node:test";
import { McpRegistrar, mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { z } from "zod";

import { mcpClient } from "#/test-support/mcp.test-utils.ts";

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

const { callTool } = mcpClient(
  new McpRegistrar(router, { clientInterceptors: [refuseUnknownArguments] }),
);

test("runs a call whose arguments the tool takes", async () => {
  const called = await callTool("echo", { slug: "card-stack" });

  assert.equal(called.isError, false);
  assert.match(called.text, /card-stack/u);
});

test("refuses an unknown argument beside valid ones, before the handler runs", async () => {
  ran.length = 0;

  const called = await callTool("echo", { reference_id: "abc", slug: "card-stack" });

  assert.equal(called.isError, true);
  assert.match(
    called.text,
    /Unknown argument \\"reference_id\\": this tool takes limit, slug\. Nothing ran\./u,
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
