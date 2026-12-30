import "server-only";
import type { CreateUploadInput, PublishInput } from "@repo/contract/build/build-schema";
import type { BuildTarget } from "@repo/contract/reference/reference-contract";
import { ORPCError } from "@orpc/server";
import { waitUntil } from "@vercel/functions";

import { findReference } from "../reference/reference-store.ts";
import { referenceView } from "../reference/reference-view.ts";
import { agentJson } from "./agent-json.ts";
import { endAgentSession, startAgentSession } from "./agent-session.ts";
import { createUploads, publishBuild, startBundle } from "./build-publish.ts";
import { findOwnBuild, findPublisher } from "./build-store.ts";
import { deleteRun, findRunBySession, insertRun, moveRun } from "./run-store.ts";
import { settleRun } from "./settle-run.ts";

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

const START_FAILED = "The agent could not start. Try again.";

/**
 * Starts a new build of a reference with the UICapsule agent: queued, then building once its session
 * is bound to its run, so the agent's tools act on this build and nothing else. An `account` build
 * publishes into its owner's account; a `repository` build (an admin's reference) opens a pull
 * request on the repo. `admit`, asked with the queued run once it exists, may refuse it with a
 * message, and the run is removed: two starts at once can't both slip under a quota. A start that
 * fails once its session is bound ends that session too, since eve may have taken the message whose
 * answer was lost; one it takes later still finds its build ended (`agentSessionReference`).
 * Returns the run's id.
 */
export const startAgentBuild = async (
  userId: string,
  referenceId: string,
  target: BuildTarget,
  admit: (run: { createdAt: Date; id: string }) => Promise<string | null> = async () => null,
) => {
  const run = await insertRun({ captureId: referenceId, target, userId });

  const refused = await admit(run);

  if (refused !== null) {
    await deleteRun(run.id);
    throw new ORPCError("FORBIDDEN", { message: refused });
  }

  try {
    await startAgentSession(openingMessage(referenceId, target), async (sessionId) => {
      await settleRun(run.id, "building", { sessionId });
    });
  } catch (error) {
    const failed = await moveRun(run.id, "failed", { error: START_FAILED });
    console.error("[agent-build] start failed", error);

    if (typeof failed?.sessionId === "string") {
      waitUntil(endAgentSession(failed.sessionId, START_FAILED));
    }

    throw new ORPCError("SERVICE_UNAVAILABLE", { message: START_FAILED });
  }

  return run.id;
};

/**
 * The build this agent session is working on, and its reference. Every agent tool goes through
 * here: a session may act only on the build it was started for, only while that build is building,
 * and only on that build's reference.
 */
const boundBuild = async (sessionId: string, referenceId: string) => {
  const run = await findRunBySession(sessionId);

  if (run?.status !== "building" || run.captureId !== referenceId) {
    throw new Error(
      `This session is not building reference ${referenceId}. If the build just started, try again in a few seconds.`,
    );
  }

  const record = await findReference(referenceId);

  if (!record) {
    throw new Error(`Reference ${referenceId} was deleted while it was being built.`);
  }

  return { record, run };
};

type Bound = Awaited<ReturnType<typeof boundBuild>>;

const accountTarget = async ({ record, run }: Bound) => {
  if (run.target !== "account") {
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
 * it publishes under, or a `repository` build, which opens a pull request instead. Its `builds` show
 * what earlier builds made, so a new one can publish under a slug of its own.
 */
export const agentReference = async (sessionId: string, referenceId: string) => {
  const bound = await boundBuild(sessionId, referenceId);
  const reference = referenceView(bound.record);

  if (bound.run.target === "repository") {
    return agentJson({
      buildId: bound.run.id,
      owner: null,
      reference,
      target: "repository" as const,
    });
  }

  const owner = await accountTarget(bound);

  return agentJson({
    buildId: bound.run.id,
    owner: { username: owner.username },
    reference,
    target: "account" as const,
  });
};

/**
 * What a session has to build: `building`, with its reference read as `agentReference` reads it;
 * `ended`, when its build has ended or its reference was deleted, so nothing it does can be kept;
 * or `unbound`, when it builds no reference (an issue's or a pull request's session). The agent's
 * sandbox is filled from it before the session's first turn.
 */
export const agentSessionReference = async (sessionId: string) => {
  const run = await findRunBySession(sessionId);

  if (run === undefined) {
    return { state: "unbound" as const };
  }

  if (run.status !== "building" || run.captureId === null) {
    return { state: "ended" as const };
  }

  return {
    material: await agentReference(sessionId, run.captureId),
    state: "building" as const,
  };
};

/**
 * Records the pull request a `repository` build opened and marks the build ready. Only a pull
 * request on this repository is accepted.
 */
export const agentRecordPullRequest = async (
  sessionId: string,
  referenceId: string,
  url: string,
) => {
  const { run } = await boundBuild(sessionId, referenceId);

  if (run.target !== "repository") {
    throw new Error(
      "This reference builds into its owner's account: finish it with publish-build.",
    );
  }

  if (!REPOSITORY_PULL.test(url)) {
    throw new Error("Pass the pull request's URL, https://github.com/kyh/uicapsule/pull/<number>.");
  }

  const stored = await settleRun(run.id, "ready", { pullRequestUrl: url });

  return {
    buildId: stored.id,
    pullRequestUrl: stored.pullRequestUrl,
    referenceId,
    status: stored.status,
  };
};

/**
 * Whether an agent session may be given the deployment's credentials: GitHub access and the assets
 * Blob store. A session building a reference into its owner's account works from someone else's
 * text, never pushes and uploads only through signed URLs, so it gets none; every other session (a
 * repository build, or one the GitHub channel started on an issue or pull request) may. A reference
 * session is bound to its build before its first message, so it never reads as unbound.
 */
export const sessionMayHoldCredentials = async (sessionId: string) =>
  (await findRunBySession(sessionId))?.target !== "account";

/**
 * Starts a bundle in the reference owner's account: its id and asset base. A slug another of the
 * account's builds holds is refused, since a new build never replaces one.
 */
export const agentStartPublish = async (sessionId: string, referenceId: string, slug: string) => {
  const publisher = await accountTarget(await boundBuild(sessionId, referenceId));

  if (await findOwnBuild(publisher.id, slug)) {
    throw new Error(`The account already has a component at ${slug}. Pick another slug.`);
  }

  return agentJson(await startBundle(publisher, slug));
};

/** Signed upload URLs for a build in the reference owner's account. */
export const agentUploadUrls = async (
  sessionId: string,
  referenceId: string,
  input: CreateUploadInput,
) =>
  agentJson(
    await createUploads(await accountTarget(await boundBuild(sessionId, referenceId)), input),
  );

/**
 * Publishes into the reference owner's account, privately, and marks this session's build ready.
 * The build keeps its session, so the page streaming its steps can finish reading them.
 */
export const agentPublish = async (
  sessionId: string,
  referenceId: string,
  input: Omit<PublishInput, "referenceIds">,
) => {
  const bound = await boundBuild(sessionId, referenceId);

  return agentJson(
    await publishBuild(
      await accountTarget(bound),
      { ...input, referenceIds: [referenceId] },
      bound.run.id,
    ),
  );
};

/**
 * Fails the build a session is working on, if it still is: for a failure outside the agent's own
 * tools, such as its sandbox not getting the reference's files or its turn ending without a result.
 * A session with no build, or whose build already ended (even in a race with this call), is left
 * alone. Returns whether a build was failed.
 */
export const agentFailSession = async (sessionId: string, error: string) => {
  const run = await findRunBySession(sessionId);

  if (run?.status !== "building") {
    return false;
  }

  return (await moveRun(run.id, "failed", { error })) !== undefined;
};

/** Records why a build failed. A build that succeeds ends with `agentPublish` instead. */
export const agentReportFailure = async (sessionId: string, referenceId: string, error: string) => {
  const { run } = await boundBuild(sessionId, referenceId);
  const stored = await settleRun(run.id, "failed", { error });

  return { buildId: stored.id, error: stored.error, referenceId, status: stored.status };
};
