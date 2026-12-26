import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { createReferenceSchema } from "@repo/contract/reference/reference-schema";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { enrichReference } from "./reference-enrich.ts";
import type { EnrichableSave } from "./reference-enrich.ts";
import { findOwnReference, insertReference, updateOwnReference } from "./reference-store.ts";

const OWNER = "user-enrich";

const ID = "0123456789abcdef";

const post = {
  author: { name: "Ana", url: "https://x.com/ana" },
  media: [],
  meta: {},
  publishedAt: null,
  site: "x",
  text: "A springy tab bar",
  title: "",
  url: "https://x.com/ana/status/1",
};

const savedAs = async (
  status: ReferenceStatus,
  request: { files?: string[]; links?: string[]; post?: typeof post },
) => {
  const input = createReferenceSchema.parse({
    description: "Springs when a tab is picked",
    files: request.files ?? [],
    id: ID,
    links: request.links ?? [],
    name: "Tab bar",
    source: request.post === undefined ? undefined : { post: request.post, url: post.url },
    tags: ["tabs"],
  });

  const saved = {
    author: null,
    description: input.description,
    name: input.name,
    post: null,
    tags: input.tags,
  };

  await getDb()
    .insert(user)
    .values({ email: "enrich@example.com", id: OWNER, name: "Enrich", username: "enrich" });
  await insertReference({
    ...saved,
    files: input.files,
    id: ID,
    links: input.links,
    status,
    userId: OWNER,
  });

  return { input, saved, userId: OWNER } satisfies EnrichableSave;
};

const stored = async () => {
  const kept = await findOwnReference(OWNER, ID);

  return kept?.reference;
};

describe("enriching a save", () => {
  resetDatabaseBeforeEach();

  test("an upload's captured post fills its blank author, and the save settles ready", async () => {
    await enrichReference(await savedAs("saved", { files: ["capture.mp4"], post }));

    const row = await stored();

    assert.equal(row?.status, "ready");
    assert.equal(row?.name, "Tab bar");
    assert.equal(row?.description, "Springs when a tab is picked");
    assert.deepEqual(row?.author, post.author);
    assert.deepEqual(row?.files, ["capture.mp4"]);
  });

  test("a link that can't be read still settles ready, with what the save came with", async () => {
    await enrichReference(await savedAs("saved", { links: ["http://127.0.0.1/private"] }));

    const row = await stored();

    assert.equal(row?.status, "ready");
    assert.equal(row?.name, "Tab bar");
    assert.deepEqual(row?.files, []);
  });

  test("a first step run again after it already moved the row carries on", async () => {
    await enrichReference(await savedAs("enriching", { files: ["capture.mp4"], post }));

    const row = await stored();

    assert.equal(row?.status, "ready");
  });

  test("a save already failed as stranded stays failed", async () => {
    await enrichReference(await savedAs("failed", { files: ["capture.mp4"], post }));

    const row = await stored();

    assert.equal(row?.status, "failed");
    assert.equal(row?.author, null);
  });

  test("an edit the owner made since the save is kept", async () => {
    const save = await savedAs("saved", { files: ["capture.mp4"], post });

    await updateOwnReference(OWNER, ID, { author: { name: "Bo", url: "" } });
    await enrichReference(save);

    const row = await stored();

    assert.deepEqual(row?.author, { name: "Bo", url: "" });
  });
});
