import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import { referenceBuild } from "@repo/db/drizzle-schema-reference";
import { STALE_AFTER_MS } from "@repo/contract/reference/stale-after";
import { eq } from "drizzle-orm";

import {
  countAgentBuildsSince,
  deleteOwnReference,
  failStranded,
  findBuild,
  findReference,
  insertBuild,
  insertReference,
  moveBuild,
} from "../reference/reference-store.ts";
import { recordPublish } from "../component/component-publish.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { agentJson } from "./agent-json.ts";
import { settleBuild } from "./settle-build.ts";
import {
  agentReference,
  agentRecordPullRequest,
  agentFailSession,
  agentReportFailure,
  agentSessionReference,
  agentStartPublish,
  sessionMayHoldCredentials,
} from "./agent-build.ts";

const PULL = "https://github.com/kyh/uicapsule/pull/301";

/**
 * eve's rule for a tool result (`parseJsonValue` in eve's shared/json): null, booleans, strings,
 * finite numbers, arrays of them, and plain objects of them. A `Date` fails it, and eve then throws
 * `ToolOutputSerializationError` instead of handing the result to the agent.
 */
const isPlainJson = (value: unknown): boolean => {
  if (value === null || typeof value === "boolean" || typeof value === "string") {
    return true;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return value.every(isPlainJson);
  }

  if (typeof value !== "object") {
    return false;
  }

  const proto: unknown = Object.getPrototypeOf(value);

  return (
    (proto === Object.prototype || proto === null) &&
    Object.values(value).every((entry) => entry === undefined || isPlainJson(entry))
  );
};

const startBuilding = async (
  userId: string,
  referenceId: string,
  target: "account" | "repository",
  sessionId: string,
) => {
  const build = await insertBuild({
    builder: "agent",
    referenceId,
    status: "queued",
    target,
    userId,
  });
  await moveBuild(build.id, "building", { sessionId });

  return build.id;
};

const building = async (target: "account" | "repository", sessionId: string) => {
  const userId = `user-${target}`;
  const referenceId = target === "account" ? "a".repeat(16) : "b".repeat(16);

  await getDb()
    .insert(user)
    .values({
      email: `${target}@example.com`,
      id: userId,
      name: target,
      role: target === "repository" ? "admin" : null,
      username: target,
    });
  await insertReference({
    description: "A dock that swells toward the cursor.",
    files: [],
    id: referenceId,
    name: "Dock",
    links: ["https://example.com/dock"],
    userId,
  });
  await startBuilding(userId, referenceId, target, sessionId);

  return referenceId;
};

describe("agent builds", () => {
  resetDatabaseBeforeEach();

  test("a repository build reads as one, refuses the account tools, and ends with its pull request", async () => {
    const referenceId = await building("repository", "session-repo");

    const read = await agentReference("session-repo", referenceId);
    assert.ok(isPlainJson(read), "get-reference must return plain JSON");
    assert.equal(read.target, "repository");
    assert.equal(read.owner, null);

    await assert.rejects(
      agentStartPublish("session-repo", referenceId, "dock"),
      /builds into the repository/u,
    );
    await assert.rejects(
      agentRecordPullRequest("session-repo", referenceId, "https://github.com/someone/else/pull/1"),
      /pull request's URL/u,
    );
    await assert.rejects(
      agentRecordPullRequest("other-session", referenceId, PULL),
      /not building/u,
    );

    const recorded = await agentRecordPullRequest("session-repo", referenceId, PULL);
    assert.equal(recorded.status, "ready");
    assert.equal(recorded.pullRequestUrl, PULL);

    const [stored] = (await findReference(referenceId))?.builds ?? [];
    assert.equal(stored?.build.status, "ready");
    assert.equal(stored?.build.target, "repository");
    assert.equal(stored?.build.pullRequestUrl, PULL);
  });

  test("an account build keeps its owner and can't record a pull request", async () => {
    const referenceId = await building("account", "session-account");

    const read = await agentReference("session-account", referenceId);
    assert.ok(isPlainJson(read), "get-reference must return plain JSON");
    assert.equal(read.target, "account");
    assert.match(read.reference.createdAt, /^\d{4}-\d{2}-\d{2}T/u);
    assert.deepEqual(read.owner, { username: "account" });

    await assert.rejects(
      agentRecordPullRequest("session-account", referenceId, PULL),
      /publish-build/u,
    );
  });

  test("a session reads the reference it builds, and nothing once the build ends", async () => {
    const referenceId = await building("repository", "session-repo");

    assert.equal(await agentSessionReference("issue-session"), null);

    const read = await agentSessionReference("session-repo");
    assert.ok(isPlainJson(read), "the sandbox material must be plain JSON");
    assert.equal(read?.reference.id, referenceId);
    assert.equal(read?.target, "repository");

    await agentRecordPullRequest("session-repo", referenceId, PULL);
    assert.equal(await agentSessionReference("session-repo"), null);
  });

  test("a session that can't load its reference fails its build, once", async () => {
    const referenceId = await building("account", "session-account");

    assert.equal(await agentFailSession("issue-session", "nope"), false);
    assert.equal(await agentFailSession("session-account", "No files."), true);

    const [stored] = (await findReference(referenceId))?.builds ?? [];
    assert.equal(stored?.build.status, "failed");
    assert.equal(stored?.build.error, "No files.");

    assert.equal(await agentFailSession("session-account", "Again."), false);
    const [again] = (await findReference(referenceId))?.builds ?? [];
    assert.equal(again?.build.error, "No files.");
  });

  test("a turn that ends after the build was recorded leaves the result alone", async () => {
    const referenceId = await building("repository", "session-repo");
    await agentRecordPullRequest("session-repo", referenceId, PULL);

    assert.equal(await agentFailSession("session-repo", "The turn failed."), false);

    const [stored] = (await findReference(referenceId))?.builds ?? [];
    assert.equal(stored?.build.status, "ready");
    assert.equal(stored?.build.error, null);
  });

  test("only a session building into an account is kept from the credentials", async () => {
    await building("account", "session-account");
    await building("repository", "session-repo");

    assert.equal(await sessionMayHoldCredentials("session-account"), false);
    assert.equal(await sessionMayHoldCredentials("session-repo"), true);
    assert.equal(await sessionMayHoldCredentials("github-issue-session"), true);
  });

  test("a reference keeps every build, newest first, and each session acts only on its own", async () => {
    const referenceId = await building("repository", "session-first");
    await agentReportFailure("session-first", referenceId, "Too vague");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await startBuilding("user-repository", referenceId, "repository", "session-second");

    await assert.rejects(agentReference("session-first", referenceId), /not building/u);
    const read = await agentReference("session-second", referenceId);
    assert.deepEqual(
      read.reference.builds.map((build) => build.status),
      ["building", "failed"],
    );

    await agentRecordPullRequest("session-second", referenceId, PULL);
    const builds = (await findReference(referenceId))?.builds ?? [];
    assert.deepEqual(
      builds.map(({ build }) => [build.sessionId, build.status]),
      [
        ["session-second", "ready"],
        ["session-first", "failed"],
      ],
    );
  });

  test("a build never moves back, nor skips building", async () => {
    await building("account", "session-account");
    const queued = await insertBuild({
      builder: "agent",
      referenceId: "a".repeat(16),
      status: "queued",
      target: "account",
      userId: "user-account",
    });

    assert.equal(await moveBuild(queued.id, "ready"), undefined);
    assert.equal((await moveBuild(queued.id, "failed", { error: "x" }))?.status, "failed");
    assert.equal(await moveBuild(queued.id, "building", { sessionId: "late" }), undefined);
  });

  test("a move that loses its race reports the stored outcome instead of its own", async () => {
    const referenceId = await building("repository", "session-repo");
    const [record] = (await findReference(referenceId))?.builds ?? [];
    const id = record?.build.id ?? "";

    await settleBuild(id, "failed", { error: "Too vague" });

    await assert.rejects(
      settleBuild(id, "ready", { pullRequestUrl: PULL }),
      /already failed, so it can't become ready/u,
    );

    const [stored] = (await findReference(referenceId))?.builds ?? [];
    assert.equal(stored?.build.status, "failed");
    assert.equal(stored?.build.pullRequestUrl, null);
    await assert.rejects(settleBuild("missing", "failed"), /no longer exists/u);
  });

  test("publishing into a build that already failed leaves no component behind", async () => {
    const referenceId = await building("account", "session-account");
    const [record] = (await findReference(referenceId))?.builds ?? [];
    const id = record?.build.id ?? "";
    const input = {
      build: "b1",
      description: "",
      name: "Dock",
      referenceId,
      slug: "dock",
      tags: [],
    };

    await settleBuild(id, "failed", { error: "Gave up" });
    await assert.rejects(recordPublish("user-account", input, id), /already failed/u);
    assert.deepEqual(await getDb().select().from(contentComponent), []);

    const [late] = (await findReference(referenceId))?.builds ?? [];
    assert.equal(late?.build.status, "failed");
    assert.equal(late?.build.componentId, null);
  });

  test("a queued build counts against the quota until it fails, and a timed-out one still counts", async () => {
    await building("account", "session-account");
    const queued = await insertBuild({
      builder: "agent",
      referenceId: "a".repeat(16),
      status: "queued",
      target: "account",
      userId: "user-account",
    });

    assert.equal(await countAgentBuildsSince("user-account", new Date(0)), 2);

    await failStranded("user-account", Date.now() + STALE_AFTER_MS.queued + 1000);
    assert.equal(await countAgentBuildsSince("user-account", new Date(0)), 1);
    assert.equal((await findBuild(queued.id))?.status, "failed");

    await failStranded("user-account", Date.now() + STALE_AFTER_MS.building + 1000);
    const timedOut = (await findReference("a".repeat(16)))?.builds.find(
      ({ build }) => build.sessionId === "session-account",
    );

    assert.equal(timedOut?.build.status, "failed");
    assert.match(timedOut?.build.error ?? "", /timed out/u);
    assert.equal(await countAgentBuildsSince("user-account", new Date(0)), 1);
  });

  test("a stranded build is failed by how long it has been in its state, not its age", async () => {
    await building("account", "session-account");
    const late = await insertBuild({
      builder: "agent",
      referenceId: "a".repeat(16),
      status: "queued",
      target: "account",
      userId: "user-account",
    });
    const longAgo = new Date(Date.now() - STALE_AFTER_MS.queued - 60_000);

    await getDb()
      .update(referenceBuild)
      .set({ createdAt: longAgo, updatedAt: longAgo })
      .where(eq(referenceBuild.id, late.id));
    await moveBuild(late.id, "building", { sessionId: "session-late" });
    await failStranded("user-account");

    assert.equal((await findBuild(late.id))?.status, "building");
  });

  test("racing starts are admitted in order, so only the ones past the cap are refused", async () => {
    await building("account", "session-account");

    const racers = [];

    for (let index = 0; index < 3; index += 1) {
      racers.push(
        await insertBuild({
          builder: "agent",
          referenceId: "a".repeat(16),
          status: "queued",
          target: "account",
          userId: "user-account",
        }),
      );
    }

    const ranks = await Promise.all(
      racers.map(
        async (build) => await countAgentBuildsSince("user-account", new Date(0), { upTo: build }),
      ),
    );

    assert.deepEqual(
      [...ranks].toSorted((a, b) => a - b),
      [2, 3, 4],
    );
  });

  test("a deleted reference's builds stay, without it, and still count against the quota", async () => {
    const referenceId = await building("account", "session-account");
    await deleteOwnReference("user-account", referenceId);

    assert.equal(await countAgentBuildsSince("user-account", new Date(0)), 1);
    await assert.rejects(agentReference("session-account", referenceId), /not building/u);
  });
});

describe("agent tool results", () => {
  test("agentJson turns dates into ISO strings so eve accepts the result", () => {
    const createdAt = new Date("2026-12-08T22:27:25.000Z");
    const view = { component: { createdAt, updatedAt: createdAt }, files: [{ createdAt }] };

    assert.equal(isPlainJson(view), false);

    const json = agentJson(view);
    assert.ok(isPlainJson(json));
    assert.deepEqual(json, {
      component: { createdAt: createdAt.toISOString(), updatedAt: createdAt.toISOString() },
      files: [{ createdAt: createdAt.toISOString() }],
    });
  });
});
