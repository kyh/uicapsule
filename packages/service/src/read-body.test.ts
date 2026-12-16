import assert from "node:assert/strict";
import { test } from "node:test";
import { readBody } from "./read-body.ts";

const request = (parts: string[], headers?: Record<string, string>) =>
  new Request("https://example.org/api/search", {
    body: new Blob(parts).stream(),
    headers,
    method: "POST",
    duplex: "half",
  });

test("request limits count bytes even with missing or inaccurate content length", async () => {
  const parts = ["abc", "é"];
  const streamed = request(parts);
  assert.equal(streamed.headers.get("content-length"), null);
  assert.equal(await readBody(streamed, 4), null);
  assert.equal(await readBody(request(parts, { "content-length": "1" }), 4), null);
  assert.deepEqual(await readBody(request(parts), 5), Buffer.from("abcé"));
});
