import assert from "node:assert/strict";
import { test } from "node:test";

import { attachmentMetaSchema } from "@repo/contract/request/attachment-schema";

import { uploadAttachment } from "./github-attachment.ts";

const meta = attachmentMetaSchema.parse({ name: "clip.mov", size: 3, type: "video/quicktime" });
const blob = new Blob(["abc"]);

test("posts raw bytes to GitHub's user-attachments store for this repository", async () => {
  let received: Request | undefined;

  const url = await uploadAttachment(meta, blob, {
    send: async (input, init) => {
      received = new Request(input, init);

      return await Promise.resolve(
        Response.json({ url: "https://github.com/user-attachments/assets/abc-123" }),
      );
    },
    token: "test-token",
  });

  assert.equal(url, "https://github.com/user-attachments/assets/abc-123");
  assert.ok(received);
  const target = new URL(received.url);
  assert.equal(
    target.origin + target.pathname,
    "https://uploads.github.com/user-attachments/assets",
  );
  assert.equal(target.searchParams.get("name"), "clip.mov");
  assert.equal(target.searchParams.get("content_type"), "video/quicktime");
  assert.equal(target.searchParams.get("repository_id"), "329844766");
  assert.equal(received.headers.get("authorization"), "Bearer test-token");
  assert.equal(received.headers.get("content-type"), "application/octet-stream");
  assert.equal(await received.text(), "abc");
});

test("refuses an asset URL outside GitHub's attachment host", async () => {
  await assert.rejects(
    uploadAttachment(meta, blob, {
      send: async () => await Promise.resolve(Response.json({ url: "https://evil.example/x" })),
      token: "test-token",
    }),
    { status: 500 },
  );
});

test("is unavailable without a token and on provider or network failure", async () => {
  await assert.rejects(
    uploadAttachment(meta, blob, {
      send: async () => await Promise.resolve(Response.json({})),
      token: undefined,
    }),
    { status: 503 },
  );
  await assert.rejects(
    uploadAttachment(meta, blob, {
      send: async () => await Promise.resolve(new Response("no", { status: 401 })),
      token: "test-token",
    }),
    { status: 503 },
  );
  await assert.rejects(
    uploadAttachment(meta, blob, {
      send: async () => await Promise.reject(new Error("offline")),
      token: "test-token",
    }),
    { status: 503 },
  );
});
