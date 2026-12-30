import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { startBundle } from "./build-publish.ts";
import { setVisibility, upsertBuild } from "./build-store.ts";
import { visibleBuild, visibleBuilds } from "./build-showcase.ts";
import { framedBuild, previewUrl } from "./preview-key.ts";

const account = async (id: string, username: string | null) => {
  await getDb()
    .insert(user)
    .values({ email: `${id}@example.com`, id, name: id, username });

  return { id, username };
};

const published = async (userId: string, slug: string) =>
  await upsertBuild({
    bundle: "b".repeat(16),
    description: "",
    name: "Dial",
    slug,
    tags: [],
    userId,
  });

resetDatabaseBeforeEach();

describe("who can start a build", () => {
  test("an account with no username claims one as it starts its first build", async () => {
    const fresh = await account("fresh", null);

    await assert.rejects(startBundle(fresh, "dial"), /Pick a username first/u);

    const { assetBase } = await startBundle(fresh, "dial", "maker");
    assert.match(assetBase, /\/components\/fresh\/dial\//u);
  });

  test("a username another account holds is refused", async () => {
    await account("holder", "maker");
    const fresh = await account("fresh", null);

    await assert.rejects(startBundle(fresh, "dial", "maker"), /maker is taken/u);
  });

  test("an account that has a username keeps it", async () => {
    const owner = await account("owner", "maker");

    await startBundle(owner, "dial", "other");
    await assert.rejects(startBundle(await account("late", null), "dial", "maker"), /taken/u);
  });
});

describe("who can open a preview frame", () => {
  test("a public component opens for anyone", async () => {
    const owner = await account("owner", "maker");
    const row = await published(owner.id, "dial");
    await setVisibility(row.id, "public");

    const framed = await framedBuild("maker", "dial", null);
    assert.equal(framed?.name, "Dial");
    assert.equal(framed?.visibility, "public");
    assert.match(framed?.bundleKey ?? "", /^components\/owner\/dial\//u);
  });

  test("a private component opens only with its owner's link", async () => {
    const owner = await account("owner", "maker");
    const row = await published(owner.id, "dial");
    const key = new URL(await previewUrl(row, "maker", "dial")).searchParams.get("key");

    assert.equal(await framedBuild("maker", "dial", null), null);
    assert.equal(await framedBuild("maker", "dial", "not-the-key"), null);

    const opened = await framedBuild("maker", "dial", key);
    assert.equal(opened?.visibility, "private");
  });

  test("an unknown or malformed address shows nothing", async () => {
    await account("owner", "maker");

    assert.equal(await framedBuild("maker", "missing", null), null);
    assert.equal(await framedBuild("Not A Handle", "dial", null), null);
  });
});

const visibleSlugs = async (viewerId: string | null) => {
  const found = await visibleBuilds(viewerId);

  return found.map((component) => component.slug).toSorted();
};

describe("who can find a component in search", () => {
  test("anyone finds public components; only the owner finds their private ones", async () => {
    const owner = await account("owner", "maker");
    const other = await account("other", "someone");
    const shown = await published(owner.id, "dial");
    await setVisibility(shown.id, "public");
    await published(owner.id, "secret");

    assert.deepEqual(await visibleSlugs(null), ["dial"]);
    assert.deepEqual(await visibleSlugs(other.id), ["dial"]);
    assert.deepEqual(await visibleSlugs(owner.id), ["dial", "secret"]);
  });

  test("a private component reads as missing to everyone but its owner", async () => {
    const owner = await account("owner", "maker");
    const other = await account("other", "someone");
    await published(owner.id, "secret");

    assert.equal(await visibleBuild("maker", "secret", null), null);
    assert.equal(await visibleBuild("maker", "secret", other.id), null);

    const own = await visibleBuild("maker", "secret", owner.id);
    assert.equal(own?.visibility, "private");
    assert.match(own?.previewUrl ?? "", /key=/u);
  });
});
