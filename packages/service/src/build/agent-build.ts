import "server-only";
import type { CreateUploadInput, PublishInput } from "@repo/contract/component/component-schema";
import type { BuildTarget } from "@repo/contract/reference/reference-contract";
import { ORPCError } from "@orpc/server";

import {
  bindSession,
  findBuildBySession,
  findReference,
  saveBuild,
} from "../reference/reference-store.ts";
import type { ReferenceRecord } from "../reference/reference-store.ts";
import { referenceView } from "../reference/reference-view.ts";
import { createUploads, publishBuild, startBuild } from "../component/component-publish.ts";
import { findPublisher } from "../component/component-store.ts";
import { agentJson } from "./agent-json.ts";
import { startAgentSession } from "./agent-session.ts";

/** A pull request on the repository an admin's reference builds into: the only URL a build may record. */
const REPOSITORY_PULL = /^https:\/\/github\.com\/kyh\/uicapsule\/pull\/\d+$/u;

/** Where the agent's sandbox holds everything saved with the reference it builds. */
export const REFERENCE_MATERIAL_DIR = "reference";

const openingMessage = (referenceId: string, target: BuildTarget) =>
  `${
    target === "repository"
      ? `Reference ${referenceId} is an admin's reference (target: repository). Build it into the repository and open a pull request.`
      : `Reference ${referenceId} is one of its owner's references (target: account). Build it and publish it into their account.`
  } Everything saved with it is in /workspace/${REFERENCE_MATERIAL_DIR}/: start with reference.md.`;

/**
 * Marks a reference building and starts the UICapsule agent on it. The session is bound to the reference,
 * so the agent's tools act on this reference and nothing else: an `account` build publishes into its
 * owner's account; a `repository` build (an admin's reference) opens a pull request on the repo.
 */
export const startAgentBuild = async (referenceId: string, target: BuildTarget) => {
  await saveBuild({ builder: "agent", referenceId, status: "building", target });

  try {
    await startAgentSession(openingMessage(referenceId, target), (sessionId) =>
      bindSession(referenceId, sessionId),
    );
  } catch (error) {
    await saveBuild({
      builder: "agent",
      referenceId,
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
 * The reference this agent session is building. Every agent tool goes through here: a session may
 * act only on the reference it was started for, and only while that reference is building.
 */
const boundReference = async (sessionId: string, referenceId: string) => {
  const record = await findReference(referenceId);

  if (record?.build?.sessionId !== sessionId || record.build.status !== "building") {
    throw new Error(
      `This session is not building reference ${referenceId}. If the build just started, try again in a few seconds.`,
    );
  }

  return record;
};

const accountTarget = async (record: ReferenceRecord) => {
  if (record.build?.target !== "account") {
    throw new Error(
      "This reference builds into the repository: open a pull request and record it with report-pull-request. Nothing is published to an account.",
    );
  }

  const publisher = await findPublisher(record.reference.userId);

  if (!publisher) {
    throw new Error("The reference's owner no longer exists.");
  }

  return publisher;
};

/**
 * The reference an agent session is building and where it goes: an `account` build with the username
 * it publishes under, or a `repository` build, which opens a pull request instead.
 */
export const agentReference = async (sessionId: string, referenceId: string) => {
  const record = await boundReference(sessionId, referenceId);

  if (record.build?.target === "repository") {
    return agentJson({
      reference: referenceView(record),
      owner: null,
      target: "repository" as const,
    });
  }

  const owner = await accountTarget(record);

  return agentJson({
    reference: referenceView(record),
    owner: { username: owner.username },
    target: "account" as const,
  });
};

/**
 * The reference a session is building, read as `agentReference` reads it, or null when the session
 * builds none (an issue's or a pull request's session) or its build has ended. The agent's sandbox is
 * filled from it before the session's first turn.
 */
export const agentSessionReference = async (sessionId: string) => {
  const build = await findBuildBySession(sessionId);

  if (build?.status !== "building") {
    return null;
  }

  return await agentReference(sessionId, build.referenceId);
};

/**
 * Records the pull request a `repository` build opened and marks the reference built. Only a pull
 * request on this repository is accepted.
 */
export const agentRecordPullRequest = async (
  sessionId: string,
  referenceId: string,
  url: string,
) => {
  const record = await boundReference(sessionId, referenceId);

  if (record.build?.target !== "repository") {
    throw new Error(
      "This reference builds into its owner's account: finish it with publish-build.",
    );
  }

  if (!REPOSITORY_PULL.test(url)) {
    throw new Error("Pass the pull request's URL, https://github.com/kyh/uicapsule/pull/<number>.");
  }

  await saveBuild({
    builder: "agent",
    referenceId,
    pullRequestUrl: url,
    sessionId,
    status: "built",
    target: "repository",
  });

  return { referenceId, pullRequestUrl: url, status: "built" as const };
};

/**
 * Whether an agent session may have GitHub access. A session building a reference into its owner's
 * account never pushes, so it gets none; every other session (a repository build, or one the
 * GitHub channel started on an issue or pull request) may.
 */
export const sessionMayUseGitHub = async (sessionId: string) =>
  (await findBuildBySession(sessionId))?.target !== "account";

/** Starts a build in the reference owner's account: its id and asset base. */
export const agentStartPublish = async (sessionId: string, referenceId: string, slug: string) =>
  agentJson(
    await startBuild(await accountTarget(await boundReference(sessionId, referenceId)), slug),
  );

/** Signed upload URLs for a build in the reference owner's account. */
export const agentUploadUrls = async (
  sessionId: string,
  referenceId: string,
  input: CreateUploadInput,
) =>
  agentJson(
    await createUploads(await accountTarget(await boundReference(sessionId, referenceId)), input),
  );

/**
 * Publishes the build into the reference owner's account, privately, and marks the reference built.
 * The build keeps its session, so the page streaming its steps can finish reading them.
 */
export const agentPublish = async (
  sessionId: string,
  referenceId: string,
  input: Omit<PublishInput, "referenceId">,
) =>
  agentJson(
    await publishBuild(
      await accountTarget(await boundReference(sessionId, referenceId)),
      { ...input, referenceId },
      "agent",
      sessionId,
    ),
  );

/**
 * Fails the build a session is working on, if it still is: for a failure outside the agent's own
 * tools, such as its sandbox not getting the reference's files.
 */
export const agentFailSession = async (sessionId: string, error: string) => {
  const build = await findBuildBySession(sessionId);

  if (build?.status === "building") {
    await agentReportFailure(sessionId, build.referenceId, error);
  }
};

/** Records why a build failed. A build that succeeds ends with `agentPublish` instead. */
export const agentReportFailure = async (sessionId: string, referenceId: string, error: string) => {
  const record = await boundReference(sessionId, referenceId);
  await saveBuild({
    builder: "agent",
    referenceId,
    error,
    sessionId,
    status: "failed",
    target: record.build?.target ?? "account",
  });

  return { referenceId, status: "failed" as const };
};
