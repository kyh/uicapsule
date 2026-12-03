import "server-only";
import type { CreateUploadInput, PublishInput } from "@repo/contract/component/component-schema";
import { ORPCError } from "@orpc/server";

import { bindSession, findCapture, saveBuild } from "../capture/capture-store.ts";
import type { CaptureRecord } from "../capture/capture-store.ts";
import { captureView } from "../capture/capture-view.ts";
import { createUploads, publishBuild, startBuild } from "../component/component-publish.ts";
import { findPublisher } from "../component/component-store.ts";
import { startAgentSession } from "./agent-session.ts";

const openingMessage = (captureId: string) =>
  `Capture ${captureId} is in its owner's build queue. Build it and publish it into their account.`;

/**
 * Marks a capture building and starts the UICapsule agent on it. The session is bound to the
 * capture, so the agent's tools act on this capture, and its owner's account, and nothing else.
 */
export const startAgentBuild = async (captureId: string) => {
  await saveBuild({ builder: "agent", captureId, status: "building" });

  try {
    await bindSession(captureId, await startAgentSession(openingMessage(captureId)));
  } catch (error) {
    await saveBuild({
      builder: "agent",
      captureId,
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
 * The capture this agent session is building. Every agent tool goes through here: a session may
 * act only on the capture it was started for, and only while that capture is building.
 */
const boundCapture = async (sessionId: string, captureId: string) => {
  const record = await findCapture(captureId);

  if (record?.build?.sessionId !== sessionId || record.build.status !== "building") {
    throw new Error(
      `This session is not building capture ${captureId}. If the build just started, try again in a few seconds.`,
    );
  }

  return record;
};

const accountTarget = async (record: CaptureRecord) => {
  const publisher = await findPublisher(record.capture.userId);

  if (!publisher) {
    throw new Error("The capture's owner no longer exists.");
  }

  return publisher;
};

/** The capture an agent session is building, and the username it publishes under. */
export const agentCapture = async (sessionId: string, captureId: string) => {
  const record = await boundCapture(sessionId, captureId);
  const owner = await accountTarget(record);

  return { capture: captureView(record), owner: { username: owner.username } };
};

/** Starts a build in the capture owner's account: its id and asset base. */
export const agentStartPublish = async (sessionId: string, captureId: string, slug: string) =>
  await startBuild(await accountTarget(await boundCapture(sessionId, captureId)), slug);

/** Signed upload URLs for a build in the capture owner's account. */
export const agentUploadUrls = async (
  sessionId: string,
  captureId: string,
  input: CreateUploadInput,
) => await createUploads(await accountTarget(await boundCapture(sessionId, captureId)), input);

/** Publishes the build into the capture owner's account, privately, and marks the capture built. */
export const agentPublish = async (
  sessionId: string,
  captureId: string,
  input: Omit<PublishInput, "captureId">,
) =>
  await publishBuild(
    await accountTarget(await boundCapture(sessionId, captureId)),
    { ...input, captureId },
    "agent",
  );

/** Records why a build failed. A build that succeeds ends with `agentPublish` instead. */
export const agentReportFailure = async (sessionId: string, captureId: string, error: string) => {
  await boundCapture(sessionId, captureId);
  await saveBuild({ builder: "agent", captureId, error, sessionId, status: "failed" });

  return { captureId, status: "failed" as const };
};
