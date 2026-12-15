import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";

import { findReference, insertReference, saveBuild } from "../reference/reference-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { agentJson } from "./agent-json.ts";
import {
  agentReference,
  agentRecordPullRequest,
  agentFailSession,
  agentSessionReference,
  agentStartPublish,
  sessionMayUseGitHub,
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
  await saveBuild({ builder: "agent", referenceId, sessionId, status: "building", target });

  return referenceId;
};

describe("agent builds by target", () => {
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

    assert.deepEqual(await agentRecordPullRequest("session-repo", referenceId, PULL), {
      referenceId,
      pullRequestUrl: PULL,
      status: "built",
    });

    const stored = await findReference(referenceId);
    assert.equal(stored?.build?.status, "built");
    assert.equal(stored?.build?.target, "repository");
    assert.equal(stored?.build?.pullRequestUrl, PULL);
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

    await agentFailSession("issue-session", "nope");
    await agentFailSession("session-account", "No files.");

    const stored = await findReference(referenceId);
    assert.equal(stored?.build?.status, "failed");
    assert.equal(stored?.build?.error, "No files.");

    await agentFailSession("session-account", "Again.");
    assert.equal((await findReference(referenceId))?.build?.error, "No files.");
  });

  test("only a session building into an account is kept off GitHub", async () => {
    await building("account", "session-account");
    await building("repository", "session-repo");

    assert.equal(await sessionMayUseGitHub("session-account"), false);
    assert.equal(await sessionMayUseGitHub("session-repo"), true);
    assert.equal(await sessionMayUseGitHub("github-issue-session"), true);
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
