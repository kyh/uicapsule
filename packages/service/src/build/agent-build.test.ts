import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { getDb } from "@repo/db/drizzle-client";

import { findIdea, insertIdea, saveBuild } from "../idea/idea-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import {
  agentIdea,
  agentRecordPullRequest,
  agentStartPublish,
  sessionMayUseGitHub,
} from "./agent-build.ts";

const PULL = "https://github.com/kyh/uicapsule/pull/301";

const building = async (target: "account" | "repository", sessionId: string) => {
  const userId = `user-${target}`;
  const ideaId = target === "account" ? "a".repeat(16) : "b".repeat(16);

  await getDb()
    .insert(user)
    .values({
      email: `${target}@example.com`,
      id: userId,
      name: target,
      role: target === "repository" ? "admin" : null,
      username: target,
    });
  await insertIdea({
    description: "A dock that swells toward the cursor.",
    files: [],
    id: ideaId,
    name: "Dock",
    references: ["https://example.com/dock"],
    userId,
  });
  await saveBuild({ builder: "agent", ideaId, sessionId, status: "building", target });

  return ideaId;
};

describe("agent builds by target", () => {
  resetDatabaseBeforeEach();

  test("a repository build reads as one, refuses the account tools, and ends with its pull request", async () => {
    const ideaId = await building("repository", "session-repo");

    const read = await agentIdea("session-repo", ideaId);
    assert.equal(read.target, "repository");
    assert.equal(read.owner, null);

    await assert.rejects(
      agentStartPublish("session-repo", ideaId, "dock"),
      /builds into the repository/u,
    );
    await assert.rejects(
      agentRecordPullRequest("session-repo", ideaId, "https://github.com/someone/else/pull/1"),
      /pull request's URL/u,
    );
    await assert.rejects(agentRecordPullRequest("other-session", ideaId, PULL), /not building/u);

    assert.deepEqual(await agentRecordPullRequest("session-repo", ideaId, PULL), {
      ideaId,
      pullRequestUrl: PULL,
      status: "built",
    });

    const stored = await findIdea(ideaId);
    assert.equal(stored?.build?.status, "built");
    assert.equal(stored?.build?.target, "repository");
    assert.equal(stored?.build?.pullRequestUrl, PULL);
  });

  test("an account build keeps its owner and can't record a pull request", async () => {
    const ideaId = await building("account", "session-account");

    const read = await agentIdea("session-account", ideaId);
    assert.equal(read.target, "account");
    assert.deepEqual(read.owner, { username: "account" });

    await assert.rejects(agentRecordPullRequest("session-account", ideaId, PULL), /publish-build/u);
  });

  test("only a session building into an account is kept off GitHub", async () => {
    await building("account", "session-account");
    await building("repository", "session-repo");

    assert.equal(await sessionMayUseGitHub("session-account"), false);
    assert.equal(await sessionMayUseGitHub("session-repo"), true);
    assert.equal(await sessionMayUseGitHub("github-issue-session"), true);
  });
});
