import assert from "node:assert/strict";
import { test } from "node:test";

import {
  IDEA_MAX_FILE_BYTES,
  ideaContentType,
  ideaExtension,
  ideaFieldsSchema,
  ideaFileKey,
  ideaFileKind,
  ideaIdSchema,
  createIdeaSchema,
  newIdeaId,
  prepareIdeaSchema,
} from "./idea-schema.ts";

const prepare = (files: { name: string; size: number }[]) =>
  prepareIdeaSchema.safeParse({ files }).success;

test("a save takes a screenshot or recording and up to two more", () => {
  assert.ok(prepare([{ name: "idea.png", size: 10 }]));
  assert.ok(
    prepare([
      { name: "idea.webp", size: 10 },
      { name: "video.mov", size: IDEA_MAX_FILE_BYTES },
    ]),
  );
  assert.ok(prepare([]));
  assert.ok(!prepare([{ name: "idea.png", size: IDEA_MAX_FILE_BYTES + 1 }]));
  assert.ok(!prepare([{ name: "idea.png", size: 0 }]));
  assert.ok(
    !prepare([
      { name: "idea.png", size: 1 },
      { name: "idea.png", size: 1 },
    ]),
  );
  assert.ok(!prepare(Array.from({ length: 4 }, (_, i) => ({ name: `f${i}.png`, size: 1 }))));
});

test("file names stay one plain segment of an allowed type", () => {
  for (const bad of ["../x.png", "a/b.png", ".png", "x.js", "x.html", "x", "x y.png"]) {
    assert.ok(!prepare([{ name: bad, size: 1 }]), bad);
  }

  assert.equal(ideaContentType("video.webm"), "video/webm");
  assert.equal(ideaContentType("CLIP.MOV"), "video/quicktime");
  assert.equal(ideaExtension("image/jpeg"), ".jpg");
  assert.equal(ideaExtension("text/html"), undefined);
  assert.equal(ideaFileKind("video/mp4"), "video");
  assert.equal(ideaFileKind("image/svg+xml"), undefined);
});

test("an idea needs a name; its page, credit and description are optional", () => {
  const fields = { description: "", references: [] };

  assert.ok(ideaFieldsSchema.safeParse({ ...fields, name: "Shutter" }).success);
  assert.ok(!ideaFieldsSchema.safeParse({ ...fields, name: "  " }).success);
  assert.ok(!ideaFieldsSchema.safeParse({ ...fields, name: "x", source: { url: "nope" } }).success);
  assert.ok(
    !ideaFieldsSchema.safeParse({
      ...fields,
      credit: { name: "", url: "https://a.b" },
      name: "x",
    }).success,
  );

  const create = (files: string[], references: string[]) =>
    createIdeaSchema.safeParse({ ...fields, files, id: newIdeaId(), name: "x", references })
      .success;

  assert.ok(create(["a.png"], []));
  assert.ok(create([], ["https://x.com/a"]));
  assert.ok(!create([], []));
});

test("ids are fresh hex and key files under their owner, or under anonymous", () => {
  const id = newIdeaId();

  assert.ok(ideaIdSchema.safeParse(id).success);
  assert.notEqual(id, newIdeaId());
  assert.equal(ideaFileKey("u1", id, "idea.png"), `ideas/u1/${id}/idea.png`);
  assert.equal(ideaFileKey(null, id, "idea.png"), `ideas/anonymous/${id}/idea.png`);
});
