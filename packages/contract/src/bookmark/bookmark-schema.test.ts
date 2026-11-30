import assert from "node:assert/strict";
import { test } from "node:test";

import {
  BOOKMARK_MAX_FILE_BYTES,
  bookmarkContentType,
  bookmarkExtension,
  bookmarkFieldsSchema,
  bookmarkFileKey,
  bookmarkIdSchema,
  newBookmarkId,
  prepareBookmarkSchema,
} from "./bookmark-schema";

const prepare = (files: { name: string; size: number }[]) =>
  prepareBookmarkSchema.safeParse({ files }).success;

test("a save takes the screenshot and up to two more images or videos", () => {
  assert.ok(prepare([{ name: "capture.png", size: 10 }]));
  assert.ok(
    prepare([
      { name: "capture.webp", size: 10 },
      { name: "video.mp4", size: BOOKMARK_MAX_FILE_BYTES },
    ]),
  );
  assert.ok(!prepare([]));
  assert.ok(!prepare([{ name: "capture.png", size: BOOKMARK_MAX_FILE_BYTES + 1 }]));
  assert.ok(!prepare([{ name: "capture.png", size: 0 }]));
  assert.ok(
    !prepare([
      { name: "capture.png", size: 1 },
      { name: "capture.png", size: 1 },
    ]),
  );
  assert.ok(!prepare(Array.from({ length: 4 }, (_, i) => ({ name: `f${i}.png`, size: 1 }))));
});

test("file names stay one plain segment of an allowed type", () => {
  for (const bad of ["../x.png", "a/b.png", ".png", "x.js", "x.html", "x", "x y.png"]) {
    assert.ok(!prepare([{ name: bad, size: 1 }]), bad);
  }

  assert.equal(bookmarkContentType("video.webm"), "video/webm");
  assert.equal(bookmarkExtension("image/jpeg"), ".jpeg");
  assert.equal(bookmarkExtension("text/html"), undefined);
});

test("a bookmark needs a name and its page, but no description", () => {
  const fields = { capture: { url: "https://example.com/" }, description: "", references: [] };

  assert.ok(bookmarkFieldsSchema.safeParse({ ...fields, name: "Shutter" }).success);
  assert.ok(!bookmarkFieldsSchema.safeParse({ ...fields, name: "  " }).success);
  assert.ok(
    !bookmarkFieldsSchema.safeParse({ ...fields, capture: { url: "nope" }, name: "x" }).success,
  );
});

test("ids are fresh hex and key files under their owner", () => {
  const id = newBookmarkId();

  assert.ok(bookmarkIdSchema.safeParse(id).success);
  assert.notEqual(id, newBookmarkId());
  assert.equal(bookmarkFileKey("u1", id, "capture.png"), `bookmarks/u1/${id}/capture.png`);
});
