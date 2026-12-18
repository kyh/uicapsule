import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { STALE_AFTER_MS } from "@repo/contract/reference/stale-after";
import { reference } from "@repo/db/drizzle-schema-reference";
import { createReferenceSchema, newReferenceId } from "@repo/contract/reference/reference-schema";
import { eq } from "drizzle-orm";

import {
  createReference,
  getReference,
  listReferenceTags,
  listReferences,
  saveLink,
} from "./reference-service.ts";
import { insertReference } from "./reference-store.ts";

const owner = { id: "user-share" };

const noEnrich = { enrich: () => null };

const minuteOf = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 0, minutes));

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

  test("lists the account's tags with counts, most recently used first", async () => {
    await withOwner();

    const rows: { minute: number; tags: string[] }[] = [
      { minute: 1, tags: ["motion"] },
      { minute: 2, tags: ["saas", "motion"] },
      { minute: 3, tags: ["software"] },
    ];

    await Promise.all(
      rows.map(
        async ({ minute, tags }) =>
          await insertReference({
            createdAt: minuteOf(minute),
            description: "",
            files: [],
            id: newReferenceId(),
            links: [`https://example.invalid/${String(minute)}`],
            name: "R",
            status: "ready",
            tags,
            userId: owner.id,
          }),
      ),
    );

    const tags = await listReferenceTags(owner);

    assert.deepEqual(
      tags.map((tag) => [tag.name, tag.count]),
      [
        ["software", 1],
        ["saas", 1],
        ["motion", 2],
      ],
    );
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

  test("a save still settling ten minutes after it was saved is failed in the database", async () => {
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
