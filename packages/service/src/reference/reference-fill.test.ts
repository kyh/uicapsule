import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { fillSet } from "./reference-fill.ts";
import type { FillableRow } from "./reference-fill.ts";
import {
  findOwnReference,
  insertReference,
  moveReference,
  updateOwnReference,
} from "./reference-store.ts";

const OWNER = "user-fill";

const ID = "ref_fillfillfill1";

const saved = {
  author: null,
  description: "",
  name: "Saved from x.com",
  post: null,
  tags: [],
} satisfies FillableRow;

const found = {
  author: { name: "Ana", url: "https://x.com/ana" },
  description: "A springy tab bar",
  files: ["media-1-poster.jpg", "media-1.mp4"],
  name: "Springy tab bar",
  post: {
    author: { name: "Ana", url: "https://x.com/ana" },
    media: [],
    meta: {},
    publishedAt: null,
    site: "x",
    text: "A springy tab bar",
    title: "A springy tab bar",
    url: "https://x.com/ana/status/1",
  },
  tags: ["tab-bar", "spring"],
  visualDescription: "Five icons on a bar whose highlight overshoots",
  visualTags: ["navigation", "spring"],
};

const enriching = async () => {
  await getDb()
    .insert(user)
    .values({ email: "fill@example.com", id: OWNER, name: "Fill", username: "fill" });
  await insertReference({
    ...saved,
    files: [],
    id: ID,
    links: ["https://x.com/ana/status/1"],
    status: "enriching",
    userId: OWNER,
  });
};

const settled = async () => {
  const row = await findOwnReference(OWNER, ID);

  return row?.reference;
};

describe("filling a reference's blanks", () => {
  resetDatabaseBeforeEach();

  test("fills every field the save left as it was", async () => {
    await enriching();
    await moveReference(OWNER, ID, "ready", fillSet(saved, found));

    const row = await settled();

    assert.equal(row?.status, "ready");
    assert.equal(row?.name, found.name);
    assert.equal(row?.description, found.description);
    assert.deepEqual(row?.tags, found.tags);
    assert.deepEqual(row?.author, found.author);
    assert.deepEqual(row?.post, found.post);
    assert.deepEqual(row?.files, found.files);
    assert.equal(row?.visualDescription, found.visualDescription);
    assert.deepEqual(row?.visualTags, found.visualTags);
  });

  test("keeps an edit the owner made after the step worked out its values and before it wrote them", async () => {
    await enriching();

    const values = fillSet(saved, found);

    await updateOwnReference(OWNER, ID, {
      author: { name: "Me", url: "https://example.com/me" },
      description: "my note",
      name: "My name",
      tags: ["mine"],
    });
    await moveReference(OWNER, ID, "ready", values);

    const row = await settled();

    assert.equal(row?.status, "ready");
    assert.equal(row?.name, "My name");
    assert.equal(row?.description, "my note");
    assert.equal(row?.visualDescription, found.visualDescription);
    assert.deepEqual(row?.tags, ["mine"]);
    assert.deepEqual(row?.visualTags, found.visualTags);
    assert.deepEqual(row?.author, { name: "Me", url: "https://example.com/me" });
    assert.deepEqual(row?.post, found.post);
    assert.deepEqual(row?.files, found.files);
  });

  test("keeps a field the owner cleared while the step ran", async () => {
    await enriching();

    const values = fillSet(saved, found);

    await updateOwnReference(OWNER, ID, { author: found.author, tags: ["mine"] });
    await updateOwnReference(OWNER, ID, { author: null, tags: [] });
    await moveReference(OWNER, ID, "ready", values);

    const row = await settled();

    assert.equal(row?.author, null);
    assert.deepEqual(row?.tags, []);
    assert.equal(row?.name, found.name);
    assert.equal(row?.description, found.description);
  });

  test("nothing found leaves the row alone, uploads included", () => {
    assert.deepEqual(
      fillSet(saved, {
        author: null,
        description: "",
        files: [],
        name: "",
        post: null,
        tags: [],
        visualDescription: null,
        visualTags: [],
      }),
      {},
    );
  });
});
