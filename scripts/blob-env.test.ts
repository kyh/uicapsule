import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { contentTypeFor } from "./blob-env.ts";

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
