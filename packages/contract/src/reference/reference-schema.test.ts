import assert from "node:assert/strict";
import { test } from "node:test";

import {
  REFERENCE_MAX_FILE_BYTES,
  canMoveReference,
  isSettling,
  referenceContentType,
  referenceExtension,
  referenceFieldsSchema,
  referenceFileKey,
  referenceFileKind,
  referenceIdSchema,
  createReferenceSchema,
  newReferenceId,
  prepareReferenceSchema,
  referenceSlug,
} from "./reference-schema.ts";

const prepare = (files: { name: string; size: number }[]) =>
  prepareReferenceSchema.safeParse({ files }).success;

test("a save takes a screenshot or recording and up to two more", () => {
  assert.ok(prepare([{ name: "reference.png", size: 10 }]));
  assert.ok(
    prepare([
      { name: "reference.webp", size: 10 },
      { name: "video.mov", size: REFERENCE_MAX_FILE_BYTES },
    ]),
  );
  assert.ok(prepare([]));
  assert.ok(!prepare([{ name: "reference.png", size: REFERENCE_MAX_FILE_BYTES + 1 }]));
  assert.ok(!prepare([{ name: "reference.png", size: 0 }]));
  assert.ok(
    !prepare([
      { name: "reference.png", size: 1 },
      { name: "reference.png", size: 1 },
    ]),
  );
  assert.ok(!prepare(Array.from({ length: 4 }, (_, i) => ({ name: `f${i}.png`, size: 1 }))));
});

test("file names stay one plain segment of an allowed type", () => {
  for (const bad of ["../x.png", "a/b.png", ".png", "x.js", "x.html", "x", "x y.png"]) {
    assert.ok(!prepare([{ name: bad, size: 1 }]), bad);
  }

  assert.equal(referenceContentType("video.webm"), "video/webm");
  assert.equal(referenceContentType("CLIP.MOV"), "video/quicktime");
  assert.equal(referenceExtension("image/jpeg"), ".jpg");
  assert.equal(referenceExtension("text/html"), undefined);
  assert.equal(referenceFileKind("video/mp4"), "video");
  assert.equal(referenceFileKind("image/svg+xml"), undefined);
});

test("a reference's name, page, credit and description are optional; a blank name is left for the save", () => {
  const fields = { description: "", links: [] };

  assert.ok(referenceFieldsSchema.safeParse({ ...fields, name: "Shutter" }).success);
  assert.equal(referenceFieldsSchema.parse({ ...fields, name: "  " }).name, "");
  assert.equal(referenceFieldsSchema.parse(fields).name, "");
  assert.ok(!referenceFieldsSchema.safeParse({ ...fields, name: "x".repeat(81) }).success);
  assert.ok(
    !referenceFieldsSchema.safeParse({ ...fields, name: "x", source: { url: "nope" } }).success,
  );
  assert.ok(
    !referenceFieldsSchema.safeParse({
      ...fields,
      credit: { name: "", url: "https://a.b" },
      name: "x",
    }).success,
  );

  const create = (files: string[], links: string[]) =>
    createReferenceSchema.safeParse({ ...fields, files, id: newReferenceId(), name: "x", links })
      .success;

  assert.ok(create(["a.png"], []));
  assert.ok(create([], ["https://x.com/a"]));
  assert.ok(!create([], []));
});

test("ids are fresh hex and key files under their owner, or under anonymous", () => {
  const id = newReferenceId();

  assert.ok(referenceIdSchema.safeParse(id).success);
  assert.notEqual(id, newReferenceId());
  assert.equal(referenceFileKey("u1", id, "reference.png"), `references/u1/${id}/reference.png`);
  assert.equal(
    referenceFileKey(null, id, "reference.png"),
    `references/anonymous/${id}/reference.png`,
  );
});

test("a reference id is taken with or without ref_, and comes out bare", () => {
  assert.equal(referenceIdSchema.parse("ref_0123456789abcdef"), "0123456789abcdef");
  assert.equal(referenceIdSchema.parse("0123456789abcdef"), "0123456789abcdef");
  assert.equal(referenceSlug("0123456789abcdef"), "ref_0123456789abcdef");
  assert.equal(referenceIdSchema.safeParse("ref_card-stack").success, false);
  assert.equal(referenceIdSchema.safeParse("card-stack").success, false);
});

test("a reference moves saved, enriching, then ready or failed, and never back", () => {
  assert.ok(canMoveReference("saved", "enriching"));
  assert.ok(canMoveReference("enriching", "ready"));
  assert.ok(canMoveReference("enriching", "failed"));
  assert.ok(!canMoveReference("saved", "ready"));
  assert.ok(!canMoveReference("ready", "enriching"));
  assert.ok(!canMoveReference("failed", "enriching"));
  assert.ok(isSettling("saved") && isSettling("enriching"));
  assert.ok(!isSettling("ready") && !isSettling("failed"));
});
