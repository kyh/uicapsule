import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ORPCError } from "@orpc/server";
import { user } from "@repo/db/drizzle-schema-auth";
import { build as buildTable, buildReference } from "@repo/db/drizzle-schema-build";
import { searchEntry } from "@repo/db/drizzle-schema-search";
import { getDb } from "@repo/db/drizzle-client";
import {
  BUNDLE_REQUIRED_FILES,
  bundleFileKey,
  buildSlugKey,
} from "@repo/contract/build/build-schema";
import { newReferenceId } from "@repo/contract/reference/reference-schema";
import { and, eq, isNotNull } from "drizzle-orm";

import { settleBuild } from "./settle-build.ts";
import { findReference, insertReference } from "../reference/reference-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { findBuild, insertBuild } from "./build-store.ts";
import { listPublished, publishBuild, recordPublish, unpublish } from "./build-publish.ts";

const MAX_BUILDS = 100;

const account = async (id: string, username: string | null) => {
  await getDb()
    .insert(user)
    .values({ email: `${id}@example.com`, id, name: id, username });

  return { id, username };
};

const complete = async () => await Promise.resolve(new Set<string>(BUNDLE_REQUIRED_FILES));

const partial = async () => await Promise.resolve(new Set(["index.js"]));

const publish = (slug: string, ...referenceIds: string[]) => ({
  build: "b".repeat(16),
  description: "A dial.",
  name: "Dial",
  referenceIds,
  slug,
  tags: ["motion"],
});

const publishedCount = async (userId: string) =>
  await getDb().$count(buildTable, and(eq(buildTable.userId, userId), isNotNull(buildTable.slug)));

const fill = async (userId: string, count: number) => {
  await getDb()
    .insert(buildTable)
    .values(
      Array.from({ length: count }, (_, index) => ({
        builder: "owner" as const,
        bundle: "b".repeat(16),
        publishedAt: new Date(Date.now() - 60_000),
        id: crypto.randomUUID(),
        name: `Kept ${index}`,
        slug: `kept-${index}`,
        status: "ready" as const,
        userId,
      })),
    );
};

const secondListing = (then: typeof complete) => {
  let listings = 0;

  return async () => {
    listings += 1;

    return listings === 1 ? await complete() : await then();
  };
};

const buildStatus = async (id: string) => {
  const build = await findBuild(id);

  return build?.status;
};

const agentBuild = async (userId: string) => {
  const referenceId = newReferenceId();
  await insertReference({
    description: "",
    files: [],
    id: referenceId,
    links: [],
    name: "Dial",
    userId,
  });

  const { id } = await insertBuild({
    builder: "agent",
    referenceIds: [referenceId],
    status: "building",
    target: "account",
    userId,
  });

  return { id, referenceId };
};

resetDatabaseBeforeEach();

describe("publishBuild", () => {
  test("a complete build publishes privately under the account's username, with a ready owner build", async () => {
    const owner = await account("user-publish", "maker");
    const referenceId = newReferenceId();
    await insertReference({
      description: "",
      files: [],
      id: referenceId,
      links: [],
      name: "Dial",
      userId: owner.id,
    });

    const view = await publishBuild(owner, publish("dial", referenceId), undefined, {
      listFiles: complete,
    });

    assert.equal(view.handle, "maker");
    assert.equal(view.slug, "dial");
    assert.equal(view.visibility, "private");
    assert.match(view.previewUrl, /key=/u);

    const builds = await getDb()
      .select()
      .from(buildTable)
      .innerJoin(buildReference, eq(buildReference.buildId, buildTable.id))
      .where(eq(buildReference.referenceId, referenceId));

    assert.deepEqual(
      builds.map(({ build }) => [build.builder, build.status, build.target]),
      [["owner", "ready", "account"]],
    );

    const listed = await listPublished(owner);
    assert.deepEqual(
      listed.map((component) => component.slug),
      ["dial"],
    );
  });

  test("no username, another account's reference, or a partial build publishes nothing", async () => {
    const nameless = await account("user-nameless", null);
    const owner = await account("user-publish", "maker");

    await assert.rejects(
      publishBuild(nameless, publish("dial"), undefined, { listFiles: complete }),
      {
        code: "PRECONDITION_FAILED",
      },
    );
    await assert.rejects(
      publishBuild(owner, publish("dial", newReferenceId()), undefined, { listFiles: complete }),
      { code: "NOT_FOUND" },
    );
    await assert.rejects(publishBuild(owner, publish("dial"), undefined, { listFiles: partial }), {
      code: "PRECONDITION_FAILED",
    });

    assert.equal(await publishedCount(owner.id), 0);
    assert.deepEqual(await listPublished(nameless), []);
  });
});

describe("a build and its references", () => {
  const keep = async (userId: string, name: string) => {
    const id = newReferenceId();
    await insertReference({ description: "", files: [], id, links: [], name, userId });

    return id;
  };

  test("a build links every reference it was made from, and a republish adds to them", async () => {
    const owner = await account("user-links", "maker");
    const dial = await keep(owner.id, "Dial");
    const knob = await keep(owner.id, "Knob");
    const wheel = await keep(owner.id, "Wheel");

    await publishBuild(owner, publish("dial", dial, knob), undefined, { listFiles: complete });
    const view = await publishBuild(owner, publish("dial", knob, wheel), undefined, {
      listFiles: complete,
    });

    assert.deepEqual(view.references.map((made) => made.name).toSorted(), [
      "Dial",
      "Knob",
      "Wheel",
    ]);

    await publishBuild(owner, publish("other", dial), undefined, { listFiles: complete });
    const record = await findReference(dial);
    assert.deepEqual(record?.builds.map((made) => made.slug).toSorted(), ["dial", "other"]);
  });

  test("an agent never replaces a component another build holds", async () => {
    const owner = await account("user-held", "maker");
    await recordPublish(owner.id, publish("dial"));
    const build = await agentBuild(owner.id);

    await assert.rejects(recordPublish(owner.id, publish("dial", build.referenceId), build.id), {
      code: "CONFLICT",
    });
    assert.equal(await buildStatus(build.id), "building");
  });

  test("an agent's build taken down keeps its row for the quota, and leaves search", async () => {
    const owner = await account("user-down", "maker");
    const build = await agentBuild(owner.id);
    await publishBuild(owner, publish("dial", build.referenceId), build.id, {
      listFiles: complete,
    });
    assert.equal(await getDb().$count(searchEntry, eq(searchEntry.buildId, build.id)), 1);

    await unpublish(owner, "dial", { deleteFiles: async () => await Promise.resolve([]) });

    const kept = await findBuild(build.id);
    assert.deepEqual(
      [kept?.status, kept?.slug, kept?.bundle, kept?.name],
      ["ready", null, null, ""],
    );
    assert.equal(await getDb().$count(searchEntry, eq(searchEntry.buildId, build.id)), 0);
    assert.equal(await publishedCount(owner.id), 0);
  });
});

describe("recordPublish", () => {
  test("publishing into a build that already failed leaves no component behind", async () => {
    const owner = await account("user-account", "account");
    const referenceId = newReferenceId();
    await insertReference({
      description: "",
      files: [],
      id: referenceId,
      links: [],
      name: "Dock",
      userId: owner.id,
    });

    const build = await insertBuild({
      builder: "agent",
      referenceIds: [referenceId],
      status: "queued",
      target: "account",
      userId: owner.id,
    });

    await settleBuild(build.id, "failed", { error: "Gave up" });
    await assert.rejects(recordPublish(owner.id, publish("dock", referenceId), build.id), {
      code: "CONFLICT",
    });

    assert.equal(await publishedCount(owner.id), 0);

    const [late] = await getDb().select().from(buildTable).where(eq(buildTable.id, build.id));

    assert.equal(late?.status, "failed");
    assert.equal(late?.slug, null);
  });

  test("a full account can republish a slug it has, but not add one", async () => {
    const owner = await account("user-full", "full");
    await fill(owner.id, MAX_BUILDS);

    await recordPublish(owner.id, publish("kept-0"));
    await assert.rejects(recordPublish(owner.id, publish("one-more")), { code: "FORBIDDEN" });

    assert.equal(await publishedCount(owner.id), MAX_BUILDS);
  });

  test("first publishes that all passed the early check at the cap keep exactly the cap", async () => {
    const owner = await account("user-racing", "racing");
    await fill(owner.id, MAX_BUILDS - 1);

    const racers = [0, 1, 2];
    const turns = racers.map(() => Promise.withResolvers<undefined>());
    let checked = 0;

    const listFilesOf = (racer: number) => async () => {
      checked += 1;

      if (checked === racers.length) {
        turns[0]?.resolve(undefined);
      }

      await turns[racer]?.promise;

      return await complete();
    };

    const results = await Promise.allSettled(
      racers.map(async (racer) => {
        try {
          return await publishBuild(owner, publish(`race-${racer}`), undefined, {
            listFiles: listFilesOf(racer),
          });
        } finally {
          turns[racer + 1]?.resolve(undefined);
        }
      }),
    );

    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);

    for (const result of results) {
      if (result.status === "rejected") {
        assert.ok(result.reason instanceof ORPCError);
        assert.equal(result.reason.code, "FORBIDDEN");
      }
    }

    assert.equal(await publishedCount(owner.id), MAX_BUILDS);
  });
});

describe("unpublish", () => {
  test("takes the owner's component down, then its files, and refuses a slug it doesn't have", async () => {
    const owner = await account("user-unpublish", "maker");
    await recordPublish(owner.id, publish("dial"));
    const deleted: string[] = [];

    const deleteFiles = async (prefix: string) => {
      deleted.push(prefix);

      return await Promise.resolve([]);
    };

    await assert.rejects(unpublish(owner, "missing", { deleteFiles }), { code: "NOT_FOUND" });
    assert.deepEqual(await unpublish(owner, "dial", { deleteFiles }), { slug: "dial" });
    assert.deepEqual(deleted, [buildSlugKey(owner.id, "dial")]);
    assert.equal(await publishedCount(owner.id), 0);
  });

  test("a build published while its files are deleted comes down with them", async () => {
    const owner = await account("user-unpublish", "maker");
    await recordPublish(owner.id, publish("dial"));
    const next = { ...publish("dial"), build: "c".repeat(16) };

    await unpublish(owner, "dial", {
      deleteFiles: async () => {
        await publishBuild(owner, next, undefined, { listFiles: complete });

        return BUNDLE_REQUIRED_FILES.map((file) =>
          bundleFileKey(owner.id, "dial", next.build, file),
        );
      },
    });

    assert.equal(await publishedCount(owner.id), 0);
  });

  test("a build published during the delete, whose files it didn't touch, stays", async () => {
    const owner = await account("user-unpublish", "maker");
    const first = publish("dial");
    await recordPublish(owner.id, first);

    await unpublish(owner, "dial", {
      deleteFiles: async () => {
        await recordPublish(owner.id, { ...first, build: "c".repeat(16) });

        return [bundleFileKey(owner.id, "dial", first.build, "index.js")];
      },
    });

    assert.equal(await publishedCount(owner.id), 1);
  });

  test("a publish whose files were deleted meanwhile is refused and writes nothing, its agent's build still under way", async () => {
    const owner = await account("user-unpublish", "maker");
    const build = await agentBuild(owner.id);

    await assert.rejects(
      publishBuild(owner, publish("dial", build.referenceId), build.id, {
        listFiles: secondListing(async () => await Promise.resolve(new Set())),
      }),
      { code: "CONFLICT" },
    );

    assert.equal(await publishedCount(owner.id), 0);
    assert.equal(await buildStatus(build.id), "building");
  });

  test("a publish whose files can't be listed again writes nothing, so it can be retried", async () => {
    const owner = await account("user-unpublish", "maker");
    const build = await agentBuild(owner.id);
    const input = publish("dial", build.referenceId);

    await assert.rejects(
      publishBuild(owner, input, build.id, {
        listFiles: secondListing(async () => await Promise.reject(new Error("Blob timed out"))),
      }),
      /Blob timed out/u,
    );

    assert.equal(await publishedCount(owner.id), 0);

    await publishBuild(owner, input, build.id, { listFiles: complete });

    assert.equal(await publishedCount(owner.id), 1);
    assert.equal(await buildStatus(build.id), "ready");
  });

  test("a publish lets go of the database when its files take too long to list again", async () => {
    const owner = await account("user-unpublish", "maker");
    const build = await agentBuild(owner.id);

    await assert.rejects(
      publishBuild(owner, publish("dial", build.referenceId), build.id, {
        listFiles: secondListing(async () => await Promise.withResolvers<Set<string>>().promise),
      }),
      { code: "SERVICE_UNAVAILABLE" },
    );

    assert.equal(await publishedCount(owner.id), 0);
    assert.equal(await buildStatus(build.id), "building");
  });
});
