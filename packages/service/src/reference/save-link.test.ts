import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { listReferences, saveLink } from "./reference-service.ts";

const owner = { id: "user-share" };

const withOwner = async () => {
  await getDb().insert(user).values({ email: "share@example.com", id: owner.id, name: "Share" });
};

describe("saveLink", () => {
  resetDatabaseBeforeEach();

  test("two shares of one page at once keep one reference, and both get its id", async () => {
    await withOwner();

    const [first, second] = await Promise.all([
      saveLink(owner, { description: "", url: "https://example.invalid/dock?utm_source=x" }),
      saveLink(owner, { description: "", url: "http://www.example.invalid/dock/" }),
    ]);

    assert.equal(first.reference.id, second.reference.id);
    assert.notEqual(first.existing, second.existing);

    const kept = await listReferences(owner);

    assert.equal(kept.length, 1);
  });

  test("a later share of the same page returns the saved reference", async () => {
    await withOwner();

    const saved = await saveLink(owner, {
      description: "springy",
      name: "Dock",
      url: "https://example.invalid/dock",
    });

    const again = await saveLink(owner, {
      description: "",
      url: "https://example.invalid/dock#top",
    });

    assert.equal(again.existing, true);
    assert.equal(again.reference.id, saved.reference.id);
    assert.equal(again.reference.name, "Dock");
  });

  test("names a link from its address when the page can't be read", async () => {
    await withOwner();

    const saved = await saveLink(owner, { description: "", url: "https://example.invalid/a" });

    assert.equal(saved.reference.name, "Saved from example.invalid");
    assert.deepEqual(saved.reference.links, ["https://example.invalid/a"]);
  });
});
