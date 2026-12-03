import "server-only";
import type { CreateUploadInput, PublishInput } from "@repo/contract/component/component-schema";
import type { BuildTarget } from "@repo/contract/idea/idea-contract";
import { ORPCError } from "@orpc/server";

import { bindSession, findBuildBySession, findIdea, saveBuild } from "../idea/idea-store.ts";
import type { IdeaRecord } from "../idea/idea-store.ts";
import { ideaView } from "../idea/idea-view.ts";
import { createUploads, publishBuild, startBuild } from "../component/component-publish.ts";
import { findPublisher } from "../component/component-store.ts";
import { startAgentSession } from "./agent-session.ts";

/** A pull request on the repository an admin's idea builds into: the only URL a build may record. */
const REPOSITORY_PULL = /^https:\/\/github\.com\/kyh\/uicapsule\/pull\/\d+$/u;

const openingMessage = (ideaId: string, target: BuildTarget) =>
  target === "repository"
    ? `Idea ${ideaId} is an admin's idea (target: repository). Build it into the repository and open a pull request.`
    : `Idea ${ideaId} is one of its owner's ideas (target: account). Build it and publish it into their account.`;

/**
 * Marks an idea building and starts the UICapsule agent on it. The session is bound to the idea,
 * so the agent's tools act on this idea and nothing else: an `account` build publishes into its
 * owner's account; a `repository` build (an admin's idea) opens a pull request on the repo.
 */
export const startAgentBuild = async (ideaId: string, target: BuildTarget) => {
  await saveBuild({ builder: "agent", ideaId, status: "building", target });

  try {
    await bindSession(ideaId, await startAgentSession(openingMessage(ideaId, target)));
  } catch (error) {
    await saveBuild({
      builder: "agent",
      ideaId,
      error: "The agent could not start. Try again.",
      status: "failed",
      target,
    });
    console.error("[agent-build] start failed", error);
    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: "The agent could not start. Try again.",
    });
  }
};

/**
 * The idea this agent session is building. Every agent tool goes through here: a session may
 * act only on the idea it was started for, and only while that idea is building.
 */
const boundIdea = async (sessionId: string, ideaId: string) => {
  const record = await findIdea(ideaId);

  if (record?.build?.sessionId !== sessionId || record.build.status !== "building") {
    throw new Error(
      `This session is not building idea ${ideaId}. If the build just started, try again in a few seconds.`,
    );
  }

  return record;
};

const accountTarget = async (record: IdeaRecord) => {
  if (record.build?.target !== "account") {
    throw new Error(
      "This idea builds into the repository: open a pull request and record it with report-pull-request. Nothing is published to an account.",
    );
  }

  const publisher = await findPublisher(record.idea.userId);

  if (!publisher) {
    throw new Error("The idea's owner no longer exists.");
  }

  return publisher;
};

/**
 * The idea an agent session is building and where it goes: an `account` build with the username
 * it publishes under, or a `repository` build, which opens a pull request instead.
 */
export const agentIdea = async (sessionId: string, ideaId: string) => {
  const record = await boundIdea(sessionId, ideaId);

  if (record.build?.target === "repository") {
    return { idea: ideaView(record), owner: null, target: "repository" as const };
  }

  const owner = await accountTarget(record);

  return {
    idea: ideaView(record),
    owner: { username: owner.username },
    target: "account" as const,
  };
};

/**
 * Records the pull request a `repository` build opened and marks the idea built. Only a pull
 * request on this repository is accepted.
 */
export const agentRecordPullRequest = async (sessionId: string, ideaId: string, url: string) => {
  const record = await boundIdea(sessionId, ideaId);

  if (record.build?.target !== "repository") {
    throw new Error("This idea builds into its owner's account: finish it with publish-build.");
  }

  if (!REPOSITORY_PULL.test(url)) {
    throw new Error("Pass the pull request's URL, https://github.com/kyh/uicapsule/pull/<number>.");
  }

  await saveBuild({
    builder: "agent",
    ideaId,
    pullRequestUrl: url,
    sessionId,
    status: "built",
    target: "repository",
  });

  return { ideaId, pullRequestUrl: url, status: "built" as const };
};

/**
 * Whether an agent session may have GitHub access. A session building an idea into its owner's
 * account never pushes, so it gets none; every other session (a repository build, or one the
 * GitHub channel started on an issue or pull request) may.
 */
export const sessionMayUseGitHub = async (sessionId: string) =>
  (await findBuildBySession(sessionId))?.target !== "account";

/** Starts a build in the idea owner's account: its id and asset base. */
export const agentStartPublish = async (sessionId: string, ideaId: string, slug: string) =>
  await startBuild(await accountTarget(await boundIdea(sessionId, ideaId)), slug);

/** Signed upload URLs for a build in the idea owner's account. */
export const agentUploadUrls = async (
  sessionId: string,
  ideaId: string,
  input: CreateUploadInput,
) => await createUploads(await accountTarget(await boundIdea(sessionId, ideaId)), input);

/** Publishes the build into the idea owner's account, privately, and marks the idea built. */
export const agentPublish = async (
  sessionId: string,
  ideaId: string,
  input: Omit<PublishInput, "ideaId">,
) =>
  await publishBuild(
    await accountTarget(await boundIdea(sessionId, ideaId)),
    { ...input, ideaId },
    "agent",
  );

/** Records why a build failed. A build that succeeds ends with `agentPublish` instead. */
export const agentReportFailure = async (sessionId: string, ideaId: string, error: string) => {
  const record = await boundIdea(sessionId, ideaId);
  await saveBuild({
    builder: "agent",
    ideaId,
    error,
    sessionId,
    status: "failed",
    target: record.build?.target ?? "account",
  });

  return { ideaId, status: "failed" as const };
};
