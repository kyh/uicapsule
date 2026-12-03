import "server-only";
import type { CreateUploadInput, PublishInput } from "@repo/contract/component/component-schema";
import { ORPCError } from "@orpc/server";

import { bindSession, findIdea, saveBuild } from "../idea/idea-store.ts";
import type { IdeaRecord } from "../idea/idea-store.ts";
import { ideaView } from "../idea/idea-view.ts";
import { createUploads, publishBuild, startBuild } from "../component/component-publish.ts";
import { findPublisher } from "../component/component-store.ts";
import { startAgentSession } from "./agent-session.ts";

const openingMessage = (ideaId: string) =>
  `Idea ${ideaId} is one of its owner's ideas. Build it and publish it into their account.`;

/**
 * Marks an idea building and starts the UICapsule agent on it. The session is bound to the
 * idea, so the agent's tools act on this idea, and its owner's account, and nothing else.
 */
export const startAgentBuild = async (ideaId: string) => {
  await saveBuild({ builder: "agent", ideaId, status: "building" });

  try {
    await bindSession(ideaId, await startAgentSession(openingMessage(ideaId)));
  } catch (error) {
    await saveBuild({
      builder: "agent",
      ideaId,
      error: "The agent could not start. Try again.",
      status: "failed",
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
  const publisher = await findPublisher(record.idea.userId);

  if (!publisher) {
    throw new Error("The idea's owner no longer exists.");
  }

  return publisher;
};

/** The idea an agent session is building, and the username it publishes under. */
export const agentIdea = async (sessionId: string, ideaId: string) => {
  const record = await boundIdea(sessionId, ideaId);
  const owner = await accountTarget(record);

  return { idea: ideaView(record), owner: { username: owner.username } };
};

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
  await boundIdea(sessionId, ideaId);
  await saveBuild({ builder: "agent", ideaId, error, sessionId, status: "failed" });

  return { ideaId, status: "failed" as const };
};
