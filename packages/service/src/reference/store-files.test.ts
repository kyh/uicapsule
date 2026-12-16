import assert from "node:assert/strict";
import { test } from "node:test";

import { mediaFiles } from "./sources/source.ts";
import { storeFiles } from "./store-files.ts";

test("a two-file import keeps the file that was written when the other fails", async () => {
  const written: string[] = [];

  const stored = await storeFiles(
    [
      { body: Buffer.from("still"), contentType: "image/jpeg", name: "media-1-poster.jpg" },
      { body: Buffer.from("clip"), contentType: "video/mp4", name: "media-1.mp4" },
    ],
    (name) => `references/user/ref_1/${name}`,
    async (pathname) => {
      if (pathname.endsWith(".mp4")) {
        throw new Error("Blob is down");
      }

      written.push(pathname);

      await Promise.resolve();
    },
  );

  assert.deepEqual(
    stored.map((file) => file.name),
    ["media-1-poster.jpg"],
  );
  assert.deepEqual(written, ["references/user/ref_1/media-1-poster.jpg"]);
});

const unsized = (bytes: number) =>
  new Response(
    new ReadableStream<Uint8Array>({
      pull: (controller) => {
        controller.enqueue(new Uint8Array(bytes / 4));
      },
    }),
    { headers: { "content-type": "video/mp4" } },
  );

test("a streamed video that runs past its byte cap mid-copy is dropped, and its still kept", async () => {
  const files = await mediaFiles(
    {
      media: [
        {
          height: null,
          kind: "video",
          poster: "https://cdn.example.com/still.jpg",
          sources: ["https://cdn.example.com/clip.mp4"],
          width: null,
        },
      ],
    },
    null,
    {
      lookup: async () => await Promise.resolve([{ address: "93.184.216.34" }]),
      send: async (input) =>
        await Promise.resolve(
          String(input instanceof Request ? input.url : input).endsWith(".jpg")
            ? new Response("jpeg-bytes", { headers: { "content-type": "image/jpeg" } })
            : unsized(4000),
        ),
      streamMaxBytes: 2000,
    },
  );

  const completed: string[] = [];

  const stored = await storeFiles(
    files,
    (name) => name,
    async (pathname, body) => {
      await new Response(body).arrayBuffer();
      completed.push(pathname);
    },
  );

  assert.deepEqual(
    stored.map((file) => file.name),
    ["media-1-poster.jpg"],
  );
  assert.deepEqual(completed, ["media-1-poster.jpg"]);
});
