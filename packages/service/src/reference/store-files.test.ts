import assert from "node:assert/strict";
import { test } from "node:test";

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
