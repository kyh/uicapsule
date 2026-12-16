import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { z } from "zod";

import { pinnedSend } from "./pinned-send.ts";

test("a connection is refused when its host resolves privately as it connects", async (t) => {
  const reached: string[] = [];

  const server = createServer((request, response) => {
    reached.push(request.url ?? "");
    response.end("private");
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });

  const { port } = z.object({ port: z.int() }).parse(server.address());

  await assert.rejects(
    pinnedSend(new URL(`http://localhost:${port}/admin`), {
      headers: {},
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    }),
  );
  assert.deepEqual(reached, []);
});
