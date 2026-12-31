import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ORPCError } from "@orpc/server";
import { user } from "@repo/db/drizzle-schema-auth";
import { reference } from "@repo/db/drizzle-schema-reference";
import { searchEntry } from "@repo/db/drizzle-schema-search";
import { getDb } from "@repo/db/drizzle-client";
import {
  BUNDLE_REQUIRED_FILES,
  bundleFileKey,
  componentSlugKey,
} from "@repo/contract/reference/component-schema";
import { newReferenceId } from "@repo/contract/reference/reference-schema";
import { and, eq } from "drizzle-orm";

import { findRun, insertRun, moveRun } from "../agent-build/run-store.ts";
import { settleRun } from "../agent-build/settle-run.ts";
import { getReference } from "./reference-service.ts";
import { findReference, insertReference } from "./reference-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { listPublished, publishComponent, recordPublish, unpublish } from "./component-publish.ts";

const MAX_COMPONENTS = 100;

const account = async (id: string, username: string | null) => {
  await getDb()
    .insert(user)
    .values({ email: `${id}@example.com`, id, name: id, username });

  return { id, username };
};

const complete = async () => await Promise.resolve(new Set<string>(BUNDLE_REQUIRED_FILES));

const nothingDeleted = async () => await Promise.resolve([]);

const partial = async () => await Promise.resolve(new Set(["index.js"]));

const publish = (slug: string, ...referenceIds: string[]) => ({
  bundle: "b".repeat(16),
  description: "A dial.",
  name: "Dial",
  referenceIds,
  slug,
  tags: ["motion"],
});

const publishedCount = async (userId: string) =>
  await getDb().$count(
    reference,
    and(eq(reference.userId, userId), eq(reference.kind, "component")),
  );

const fill = async (userId: string, count: number) => {
  await getDb()
    .insert(reference)
    .values(
      Array.from({ length: count }, (_, index) => ({
        bundle: "b".repeat(16),
        createdAt: new Date(Date.now() - 60_000),
        description: "",
        files: [],
        id: crypto.randomUUID(),
        kind: "component" as const,
        links: [],
        name: `Kept ${index}`,
        slug: `kept-${index}`,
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

const runStatus = async (id: string) => {
  const run = await findRun(id);

  return run?.status;
};

const agentRunOf = async (userId: string) => {
  const referenceId = newReferenceId();
  await insertReference({
    description: "",
    files: [],
    id: referenceId,
    links: [],
    name: "Dial",
    userId,
  });

  const { id } = await insertRun({ captureId: referenceId, target: "account", userId });

  await moveRun(id, "building", { sessionId: `session-${referenceId}` });

  return { id, referenceId };
};

resetDatabaseBeforeEach();

describe("publishComponent", () => {
  test("a complete bundle publishes privately under the account's username, with a ready owner build", async () => {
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

    const view = await publishComponent(owner, publish("dial", referenceId), undefined, {
      listFiles: complete,
    });

    assert.equal(view.handle, "maker");
    assert.equal(view.slug, "dial");
    assert.equal(view.visibility, "private");
    assert.match(view.previewUrl, /key=/u);

    const read = await getReference(owner, referenceId);

    assert.deepEqual(
      read.builds.map((build) => [build.builder, build.status, build.target]),
      [["owner", "ready", "account"]],
    );

    const listed = await listPublished(owner);
    assert.deepEqual(
      listed.map((component) => component.slug),
      ["dial"],
    );
  });

  test("no username, another account's reference, or a partial bundle publishes nothing", async () => {
    const nameless = await account("user-nameless", null);
    const owner = await account("user-publish", "maker");

    await assert.rejects(
      publishComponent(nameless, publish("dial"), undefined, { listFiles: complete }),
      {
        code: "PRECONDITION_FAILED",
      },
    );
    await assert.rejects(
      publishComponent(owner, publish("dial", newReferenceId()), undefined, {
        listFiles: complete,
      }),
      { code: "NOT_FOUND" },
    );
    await assert.rejects(
      publishComponent(owner, publish("dial"), undefined, { listFiles: partial }),
      {
        code: "PRECONDITION_FAILED",
      },
    );

    assert.equal(await publishedCount(owner.id), 0);
    assert.deepEqual(await listPublished(nameless), []);
  });
});

const keep = async (userId: string, name: string) => {
  const id = newReferenceId();
  await insertReference({ description: "", files: [], id, links: [], name, userId });

  return id;
};

describe("a component and its captures", () => {
  test("a component links every capture it was made from, and a republish adds to them", async () => {
    const owner = await account("user-links", "maker");
    const dial = await keep(owner.id, "Dial");
    const knob = await keep(owner.id, "Knob");
    const wheel = await keep(owner.id, "Wheel");

    await publishComponent(owner, publish("dial", dial, knob), undefined, { listFiles: complete });

    const view = await publishComponent(owner, publish("dial", knob, wheel), undefined, {
      listFiles: complete,
    });

    assert.deepEqual(view.references.map((made) => made.name).toSorted(), [
      "Dial",
      "Knob",
      "Wheel",
    ]);

    await publishComponent(owner, publish("other", dial), undefined, { listFiles: complete });
    const record = await findReference(dial);
    assert.deepEqual(record?.components.map((made) => made.slug).toSorted(), ["dial", "other"]);
  });

  test("an agent never replaces a component another run made", async () => {
    const owner = await account("user-held", "maker");
    await recordPublish(owner.id, publish("dial"));
    const run = await agentRunOf(owner.id);

    await assert.rejects(recordPublish(owner.id, publish("dial", run.referenceId), run.id), {
      code: "CONFLICT",
    });
    assert.equal(await runStatus(run.id), "building");
  });

  test("an agent's build taken down leaves its run for the quota, and leaves search", async () => {
    const owner = await account("user-down", "maker");
    const run = await agentRunOf(owner.id);
    await publishComponent(owner, publish("dial", run.referenceId), run.id, {
      listFiles: complete,
    });
    assert.equal(await getDb().$count(searchEntry), 1);

    const made = await getReference(owner, run.referenceId);
    assert.deepEqual(
      made.builds.map((build) => [build.builder, build.status, build.id]),
      [["agent", "ready", run.id]],
      "the run and the component it made read as one build",
    );

    await unpublish(owner, "dial", { deleteFiles: nothingDeleted });

    const kept = await findRun(run.id);
    assert.deepEqual([kept?.status, kept?.componentId], ["ready", null]);
    assert.equal(await getDb().$count(searchEntry), 0);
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

    const run = await insertRun({ captureId: referenceId, target: "account", userId: owner.id });

    await settleRun(run.id, "failed", { error: "Gave up" });
    await assert.rejects(recordPublish(owner.id, publish("dock", referenceId), run.id), {
      code: "CONFLICT",
    });

    assert.equal(await publishedCount(owner.id), 0);

    const late = await findRun(run.id);

    assert.equal(late?.status, "failed");
    assert.equal(late?.componentId, null);
  });

  test("a full account can republish a slug it has, but not add one", async () => {
    const owner = await account("user-full", "full");
    await fill(owner.id, MAX_COMPONENTS);

    await recordPublish(owner.id, publish("kept-0"));
    await assert.rejects(recordPublish(owner.id, publish("one-more")), { code: "FORBIDDEN" });

    assert.equal(await publishedCount(owner.id), MAX_COMPONENTS);
  });

  test("first publishes that all passed the early check at the cap keep exactly the cap", async () => {
    const owner = await account("user-racing", "racing");
    await fill(owner.id, MAX_COMPONENTS - 1);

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
          return await publishComponent(owner, publish(`race-${racer}`), undefined, {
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

    assert.equal(await publishedCount(owner.id), MAX_COMPONENTS);
  });
});

describe("unpublish", () => {
  test("deletes the component's files, then takes it down, and refuses a slug it doesn't have", async () => {
    const owner = await account("user-unpublish", "maker");
    await recordPublish(owner.id, publish("dial"));
    const deleted: string[] = [];

    const deleteFiles = async (prefix: string) => {
      deleted.push(prefix);
      assert.equal(await publishedCount(owner.id), 1);

      return [];
    };

    await assert.rejects(unpublish(owner, "missing", { deleteFiles }), { code: "NOT_FOUND" });
    assert.deepEqual(deleted, []);
    assert.deepEqual(await unpublish(owner, "dial", { deleteFiles }), { slug: "dial" });
    assert.deepEqual(deleted, [componentSlugKey(owner.id, "dial")]);
    assert.equal(await publishedCount(owner.id), 0);
  });

  test("a component whose files can't be deleted stays, and deleting it again finishes", async () => {
    const owner = await account("user-unpublish", "maker");
    await recordPublish(owner.id, publish("dial"));
    const storageDown = new Error("Blob is down");

    await assert.rejects(
      unpublish(owner, "dial", {
        deleteFiles: async () => await Promise.reject(storageDown),
      }),
      storageDown,
    );
    assert.equal(await publishedCount(owner.id), 1);

    assert.deepEqual(await unpublish(owner, "dial", { deleteFiles: nothingDeleted }), {
      slug: "dial",
    });
    assert.equal(await publishedCount(owner.id), 0);
  });

  test("a component published while its files are deleted comes down with them", async () => {
    const owner = await account("user-unpublish", "maker");
    await recordPublish(owner.id, publish("dial"));
    const next = { ...publish("dial"), bundle: "c".repeat(16) };

    await unpublish(owner, "dial", {
      deleteFiles: async () => {
        await publishComponent(owner, next, undefined, { listFiles: complete });

        return BUNDLE_REQUIRED_FILES.map((file) =>
          bundleFileKey(owner.id, "dial", next.bundle, file),
        );
      },
    });

    assert.equal(await publishedCount(owner.id), 0);
  });

  test("a component published during the delete, whose files it didn't touch, stays", async () => {
    const owner = await account("user-unpublish", "maker");
    const first = publish("dial");
    await recordPublish(owner.id, first);

    await unpublish(owner, "dial", {
      deleteFiles: async () => {
        await recordPublish(owner.id, { ...first, bundle: "c".repeat(16) });

        return [bundleFileKey(owner.id, "dial", first.bundle, "index.js")];
      },
    });

    assert.equal(await publishedCount(owner.id), 1);
  });

  test("a publish whose files were deleted meanwhile is refused and writes nothing, its agent's build still under way", async () => {
    const owner = await account("user-unpublish", "maker");
    const run = await agentRunOf(owner.id);

    await assert.rejects(
      publishComponent(owner, publish("dial", run.referenceId), run.id, {
        listFiles: secondListing(async () => await Promise.resolve(new Set())),
      }),
      { code: "CONFLICT" },
    );

    assert.equal(await publishedCount(owner.id), 0);
    assert.equal(await runStatus(run.id), "building");
  });

  test("a publish whose files can't be listed again writes nothing, so it can be retried", async () => {
    const owner = await account("user-unpublish", "maker");
    const run = await agentRunOf(owner.id);
    const input = publish("dial", run.referenceId);

    await assert.rejects(
      publishComponent(owner, input, run.id, {
        listFiles: secondListing(async () => await Promise.reject(new Error("Blob timed out"))),
      }),
      /Blob timed out/u,
    );

    assert.equal(await publishedCount(owner.id), 0);

    await publishComponent(owner, input, run.id, { listFiles: complete });

    assert.equal(await publishedCount(owner.id), 1);
    assert.equal(await runStatus(run.id), "ready");
  });

  test("a publish lets go of the database when its files take too long to list again", async () => {
    const owner = await account("user-unpublish", "maker");
    const run = await agentRunOf(owner.id);

    await assert.rejects(
      publishComponent(owner, publish("dial", run.referenceId), run.id, {
        listFiles: secondListing(async () => await Promise.withResolvers<Set<string>>().promise),
      }),
      { code: "SERVICE_UNAVAILABLE" },
    );

    assert.equal(await publishedCount(owner.id), 0);
    assert.equal(await runStatus(run.id), "building");
  });
});
