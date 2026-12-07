import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { accessHint, blobHost, blobToken, contentTypeFor } from "./blob-env.ts";

const cloud = {
  BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_store_placeholder",
  CLAUDE_CODE_REMOTE: "true",
  VERCEL_BLOB_API_URL: "https://blob.vercel-storage.com",
};

describe("blobHost", () => {
  test("reads a Claude Code cloud session as cloud, anything else as local", () => {
    assert.equal(blobHost(cloud), "cloud");
    assert.equal(blobHost({}), "local");
    assert.equal(blobHost({ CLAUDE_CODE_REMOTE: "false" }), "local");
  });
});

describe("blobToken", () => {
  test("hands a cloud session the hook's placeholder", async () => {
    assert.equal(await blobToken(cloud), cloud.BLOB_READ_WRITE_TOKEN);
  });

  test("refuses a cloud session whose API host is not the proxied one", async () => {
    await assert.rejects(blobToken({ ...cloud, VERCEL_BLOB_API_URL: "" }), /cloud-session\.sh/u);
    await assert.rejects(
      blobToken({ ...cloud, VERCEL_BLOB_API_URL: "https://vercel.com/api/blob" }),
      /cloud-session\.sh/u,
    );
  });

  test("prefers a local environment token over the file", async () => {
    assert.equal(await blobToken({ BLOB_READ_WRITE_TOKEN: "local-token" }), "local-token");
  });
});

describe("accessHint", () => {
  test("blames the network secret in the cloud and the token locally", () => {
    assert.match(accessHint(cloud), /network secret/u);
    assert.match(accessHint({}), /\.env\.local/u);
  });
});

describe("contentTypeFor", () => {
  test("maps cover and still extensions", () => {
    assert.equal(contentTypeFor("loaders.20261207.mp4"), "video/mp4");
    assert.equal(contentTypeFor("still.JPG"), "image/jpeg");
    assert.equal(contentTypeFor("cover.webp"), "image/webp");
  });

  test("refuses an unknown extension", () => {
    assert.throws(() => contentTypeFor("archive.zip"), /\.zip/u);
  });
});
