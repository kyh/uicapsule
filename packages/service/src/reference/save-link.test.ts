import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { STALE_AFTER_MS } from "@repo/contract/reference/stale-after";
import { reference } from "@repo/db/drizzle-schema-reference";
import { createReferenceSchema, newReferenceId } from "@repo/contract/reference/reference-schema";
import { eq } from "drizzle-orm";

import { createReference, getReference, listReferences, saveLink } from "./reference-service.ts";
import { insertReference } from "./reference-store.ts";

const owner = { id: "user-share" };

const noEnrich = {
  enrich: async () => {
    await Promise.resolve();
  },
};

const pick = (selector: string) =>
  createReferenceSchema.parse({
    description: "",
    files: [],
    id: newReferenceId(),
    links: ["https://example.invalid/dock"],
    name: "Dock",
    source: { selector, url: "https://example.invalid/dock" },
  });

const withOwner = async () => {
  await getDb().insert(user).values({ email: "share@example.com", id: owner.id, name: "Share" });
};

describe("saveLink", () => {
  resetDatabaseBeforeEach();

  test("two shares of one page at once keep one reference, and both get its id", async () => {
    await withOwner();

    const [first, second] = await Promise.all([
      saveLink(
        owner,
        { description: "", url: "https://example.invalid/dock?utm_source=x" },
        noEnrich,
      ),
      saveLink(owner, { description: "", url: "http://www.example.invalid/dock/" }, noEnrich),
    ]);

    assert.equal(first.reference.id, second.reference.id);
    assert.notEqual(first.existing, second.existing);

    const kept = await listReferences(owner);

    assert.equal(kept.length, 1);
  });

  test("a later share of the same page returns the saved reference", async () => {
    await withOwner();

    const saved = await saveLink(
      owner,
      {
        description: "springy",
        name: "Dock",
        url: "https://example.invalid/dock",
      },
      noEnrich,
    );

    const again = await saveLink(
      owner,
      {
        description: "",
        url: "https://example.invalid/dock#top",
      },
      noEnrich,
    );

    assert.equal(again.existing, true);
    assert.equal(again.reference.id, saved.reference.id);
    assert.equal(again.reference.name, "Dock");
  });

  test("names a link from its address when the page can't be read", async () => {
    await withOwner();

    const saved = await saveLink(
      owner,
      { description: "", url: "https://example.invalid/a" },
      noEnrich,
    );

    assert.equal(saved.reference.name, "Saved from example.invalid");
    assert.deepEqual(saved.reference.links, ["https://example.invalid/a"]);
  });

  test("a link saved without files is the reference a later share of the page finds", async () => {
    await withOwner();

    const saved = await createReference(
      owner,
      createReferenceSchema.parse({
        description: "",
        files: [],
        id: newReferenceId(),
        links: ["https://www.example.invalid/dock/?utm_source=feed"],
        name: "Dock",
      }),
    );

    assert.equal(saved.savedTo, "account");

    const shared = await saveLink(
      owner,
      { description: "", url: "https://example.invalid/dock" },
      noEnrich,
    );

    assert.equal(shared.existing, true);
    assert.equal(saved.savedTo === "account" ? saved.reference.id : "", shared.reference.id);

    const again = await createReference(
      owner,
      createReferenceSchema.parse({
        description: "",
        files: [],
        id: newReferenceId(),
        links: ["https://example.invalid/dock"],
        name: "",
      }),
    );

    assert.equal(again.savedTo === "account" ? again.reference.id : "", shared.reference.id);
    const kept = await listReferences(owner);

    assert.equal(kept.length, 1);
  });

  test("a save into a collection keeps the post it was read with and files it under its tag", async () => {
    await withOwner();

    const saved = await saveLink(
      owner,
      {
        description: "",
        post: {
          author: { name: "Kevin", url: "https://x.com/kevin" },
          media: [],
          meta: {},
          publishedAt: null,
          site: "x",
          text: "tiny hover",
          title: "tiny hover",
          url: "https://x.com/kevin/status/1",
        },
        tags: ["Software"],
        url: "https://x.com/kevin/status/1",
      },
      noEnrich,
    );

    assert.equal(saved.existing, false);
    assert.deepEqual(saved.added, ["software"]);
    assert.deepEqual(saved.reference.tags, ["software"]);
    assert.equal(saved.reference.description, "tiny hover");
    assert.equal(saved.reference.author?.name, "Kevin");
    assert.equal(saved.reference.post?.site, "x");
  });

  test("saving a kept page into another collection adds that tag, once", async () => {
    await withOwner();

    await saveLink(
      owner,
      { description: "", tags: ["motion"], url: "https://example.invalid/dock" },
      noEnrich,
    );

    const moved = await saveLink(
      owner,
      { description: "", tags: ["saas"], url: "https://example.invalid/dock" },
      noEnrich,
    );

    assert.equal(moved.existing, true);
    assert.deepEqual(moved.added, ["saas"]);
    assert.deepEqual(moved.reference.tags, ["saas", "motion"]);

    const again = await saveLink(
      owner,
      { description: "", tags: ["saas"], url: "https://example.invalid/dock" },
      noEnrich,
    );

    assert.deepEqual(again.added, []);
    assert.deepEqual(again.reference.tags, ["saas", "motion"]);
  });

  test("two saves of a kept page at once keep both of their tags", async () => {
    await withOwner();

    const url = "https://example.invalid/dock";

    const file = async (tag: string) =>
      await saveLink(owner, { description: "", tags: [tag], url }, noEnrich);

    await file("motion");
    const [phone, laptop] = await Promise.all([file("phone"), file("laptop")]);

    assert.deepEqual([phone.added, laptop.added], [["phone"], ["laptop"]]);

    const [kept] = await listReferences(owner);
    assert.deepEqual(kept?.tags.toSorted(), ["laptop", "motion", "phone"]);
  });

  test("tags past the ten a reference holds are refused, and none it had is dropped", async () => {
    await withOwner();

    const url = "https://example.invalid/dock";
    const full = Array.from({ length: 9 }, (_, index) => `tag-${index}`);
    await saveLink(owner, { description: "", tags: full, url }, noEnrich);

    await assert.rejects(
      saveLink(owner, { description: "", tags: ["one", "two"], url }, noEnrich),
      { code: "BAD_REQUEST", message: /at most 10 tags/u },
    );

    const tenth = await saveLink(owner, { description: "", tags: ["one"], url }, noEnrich);
    assert.deepEqual(tenth.reference.tags, ["one", ...full]);

    const again = await saveLink(owner, { description: "", tags: ["one"], url }, noEnrich);
    assert.equal(again.existing, true);
    assert.deepEqual(again.added, []);
  });

  test("two picked elements of one page stay two references", async () => {
    await withOwner();

    await createReference(owner, pick("#a"), noEnrich);
    await createReference(owner, pick("#b"), noEnrich);

    const kept = await listReferences(owner);

    assert.equal(kept.length, 2);
  });

  test("saving one id twice is a conflict, not a silent no-op", async () => {
    await withOwner();

    const input = createReferenceSchema.parse({
      description: "",
      files: [],
      id: newReferenceId(),
      links: ["https://example.invalid/a"],
      name: "A",
    });

    await createReference(owner, input, noEnrich);
    await assert.rejects(
      createReference(owner, { ...input, links: ["https://example.invalid/b"] }, noEnrich),
      /already saved/u,
    );
  });

  test("a save still settling long after it was saved is failed in the database", async () => {
    await withOwner();

    const id = newReferenceId();
    const longAgo = new Date(Date.now() - STALE_AFTER_MS.settling - 60_000);

    await insertReference({
      createdAt: longAgo,
      description: "",
      files: [],
      id,
      links: ["https://example.invalid/stuck"],
      name: "Stuck",
      status: "enriching",
      userId: owner.id,
    });

    const read = await getReference(owner, id);
    const [row] = await getDb().select().from(reference).where(eq(reference.id, id));

    assert.equal(read.status, "failed");
    assert.equal(row?.status, "failed");
  });
});
