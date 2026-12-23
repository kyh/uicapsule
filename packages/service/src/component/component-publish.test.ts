import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { ORPCError } from "@orpc/server";
import { user } from "@repo/db/drizzle-schema-auth";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import { referenceBuild } from "@repo/db/drizzle-schema-reference";
import { getDb } from "@repo/db/drizzle-client";
import {
  COMPONENT_REQUIRED_FILES,
  componentFileKey,
  componentSlugKey,
} from "@repo/contract/component/component-schema";
import { newReferenceId } from "@repo/contract/reference/reference-schema";
import { eq } from "drizzle-orm";

import { settleBuild } from "../build/settle-build.ts";
import { findBuild, insertBuild, insertReference } from "../reference/reference-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { listPublished, publishBuild, recordPublish, unpublish } from "./component-publish.ts";

const MAX_COMPONENTS = 100;

const account = async (id: string, username: string | null) => {
  await getDb()
    .insert(user)
    .values({ email: `${id}@example.com`, id, name: id, username });

  return { id, username };
};

const complete = async () => await Promise.resolve(new Set<string>(COMPONENT_REQUIRED_FILES));

const partial = async () => await Promise.resolve(new Set(["index.js"]));

const publish = (slug: string, referenceId?: string) => ({
  build: "b".repeat(16),
  description: "A dial.",
  name: "Dial",
  referenceId,
  slug,
  tags: ["motion"],
});

const ownComponents = async (userId: string) =>
  await getDb().$count(contentComponent, eq(contentComponent.userId, userId));

const fill = async (userId: string, count: number) => {
  await getDb()
    .insert(contentComponent)
    .values(
      Array.from({ length: count }, (_, index) => ({
        build: "b".repeat(16),
        createdAt: new Date(Date.now() - 60_000),
        id: crypto.randomUUID(),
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
    referenceId,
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
      .from(referenceBuild)
      .where(eq(referenceBuild.referenceId, referenceId));

    assert.deepEqual(
      builds.map((build) => [build.builder, build.status, build.target]),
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

    assert.equal(await ownComponents(owner.id), 0);
    assert.deepEqual(await listPublished(nameless), []);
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
      referenceId,
      status: "queued",
      target: "account",
      userId: owner.id,
    });

    await settleBuild(build.id, "failed", { error: "Gave up" });
    await assert.rejects(recordPublish(owner.id, publish("dock", referenceId), build.id), {
      code: "CONFLICT",
    });

    assert.equal(await ownComponents(owner.id), 0);

    const [late] = await getDb()
      .select()
      .from(referenceBuild)
      .where(eq(referenceBuild.id, build.id));

    assert.equal(late?.status, "failed");
    assert.equal(late?.componentId, null);
  });

  test("a full account can republish a slug it has, but not add one", async () => {
    const owner = await account("user-full", "full");
    await fill(owner.id, MAX_COMPONENTS);

    await recordPublish(owner.id, publish("kept-0"));
    await assert.rejects(recordPublish(owner.id, publish("one-more")), { code: "FORBIDDEN" });

    assert.equal(await ownComponents(owner.id), MAX_COMPONENTS);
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

    assert.equal(await ownComponents(owner.id), MAX_COMPONENTS);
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
    assert.deepEqual(deleted, [componentSlugKey(owner.id, "dial")]);
    assert.equal(await ownComponents(owner.id), 0);
  });

  test("a build published while its files are deleted comes down with them", async () => {
    const owner = await account("user-unpublish", "maker");
    await recordPublish(owner.id, publish("dial"));
    const next = { ...publish("dial"), build: "c".repeat(16) };

    await unpublish(owner, "dial", {
      deleteFiles: async () => {
        await publishBuild(owner, next, undefined, { listFiles: complete });

        return COMPONENT_REQUIRED_FILES.map((file) =>
          componentFileKey(owner.id, "dial", next.build, file),
        );
      },
    });

    assert.equal(await ownComponents(owner.id), 0);
  });

  test("a build published during the delete, whose files it didn't touch, stays", async () => {
    const owner = await account("user-unpublish", "maker");
    const first = publish("dial");
    await recordPublish(owner.id, first);

    await unpublish(owner, "dial", {
      deleteFiles: async () => {
        await recordPublish(owner.id, { ...first, build: "c".repeat(16) });

        return [componentFileKey(owner.id, "dial", first.build, "index.js")];
      },
    });

    assert.equal(await ownComponents(owner.id), 1);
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

    assert.equal(await ownComponents(owner.id), 0);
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

    assert.equal(await ownComponents(owner.id), 0);

    await publishBuild(owner, input, build.id, { listFiles: complete });

    assert.equal(await ownComponents(owner.id), 1);
    assert.equal(await buildStatus(build.id), "ready");
  });

  test("a publish lets go of the database when its files take too long to list again", async () => {
    const owner = await account("user-unpublish", "maker");
    const build = await agentBuild(owner.id);

    await assert.rejects(
      publishBuild(owner, publish("dial", build.referenceId), build.id, {
        listFiles: secondListing(async () => await sleep(60_000, new Set(), { ref: false })),
      }),
      { code: "SERVICE_UNAVAILABLE" },
    );

    assert.equal(await ownComponents(owner.id), 0);
    assert.equal(await buildStatus(build.id), "building");
  });
});
