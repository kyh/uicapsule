import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CAPTURE_MAX_FILE_BYTES,
  captureContentType,
  captureExtension,
  captureFieldsSchema,
  captureFileKey,
  captureFileKind,
  captureIdSchema,
  createCaptureSchema,
  newCaptureId,
  prepareCaptureSchema,
} from "./capture-schema.ts";

const prepare = (files: { name: string; size: number }[]) =>
  prepareCaptureSchema.safeParse({ files }).success;

test("a save takes a screenshot or recording and up to two more", () => {
  assert.ok(prepare([{ name: "capture.png", size: 10 }]));
  assert.ok(
    prepare([
      { name: "capture.webp", size: 10 },
      { name: "video.mov", size: CAPTURE_MAX_FILE_BYTES },
    ]),
  );
  assert.ok(prepare([]));
  assert.ok(!prepare([{ name: "capture.png", size: CAPTURE_MAX_FILE_BYTES + 1 }]));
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

  assert.equal(captureContentType("video.webm"), "video/webm");
  assert.equal(captureContentType("CLIP.MOV"), "video/quicktime");
  assert.equal(captureExtension("image/jpeg"), ".jpg");
  assert.equal(captureExtension("text/html"), undefined);
  assert.equal(captureFileKind("video/mp4"), "video");
  assert.equal(captureFileKind("image/svg+xml"), undefined);
});

test("a capture needs a name; its page, credit and description are optional", () => {
  const fields = { description: "", references: [] };

  assert.ok(captureFieldsSchema.safeParse({ ...fields, name: "Shutter" }).success);
  assert.ok(!captureFieldsSchema.safeParse({ ...fields, name: "  " }).success);
  assert.ok(
    !captureFieldsSchema.safeParse({ ...fields, name: "x", source: { url: "nope" } }).success,
  );
  assert.ok(
    !captureFieldsSchema.safeParse({
      ...fields,
      credit: { name: "", url: "https://a.b" },
      name: "x",
    }).success,
  );

  const create = (files: string[], references: string[]) =>
    createCaptureSchema.safeParse({ ...fields, files, id: newCaptureId(), name: "x", references })
      .success;

  assert.ok(create(["a.png"], []));
  assert.ok(create([], ["https://x.com/a"]));
  assert.ok(!create([], []));
});

test("ids are fresh hex and key files under their owner, or under anonymous", () => {
  const id = newCaptureId();

  assert.ok(captureIdSchema.safeParse(id).success);
  assert.notEqual(id, newCaptureId());
  assert.equal(captureFileKey("u1", id, "capture.png"), `captures/u1/${id}/capture.png`);
  assert.equal(captureFileKey(null, id, "capture.png"), `captures/anonymous/${id}/capture.png`);
});
