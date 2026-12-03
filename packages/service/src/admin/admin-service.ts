import "server-only";
import type { Submission } from "@repo/contract/admin/admin-contract";
import type { ReviewInput } from "@repo/contract/admin/admin-schema";
import {
  COMPONENT_COVER_FILE,
  componentBuildKey,
  componentFileKey,
  componentPath,
} from "@repo/contract/component/component-schema";
import { ORPCError } from "@orpc/server";

import { startAgentBuild } from "../build/agent-build.ts";
import { findCapture, listPublicQueue, saveBuild } from "../capture/capture-store.ts";
import { queuedView } from "../capture/capture-view.ts";
import { findSubmission, listSubmissions, reviewSubmission } from "../component/component-store.ts";
import type { SubmissionRecord } from "../component/component-store.ts";
import { previewUrl } from "../component/preview-key.ts";
import { listPathnames } from "../storage/blob.ts";

const publicCapture = async (id: string) => {
  const record = await findCapture(id);

  if (record?.capture.userId !== null || !record.build) {
    throw new ORPCError("NOT_FOUND", { message: `No capture ${id} in the public queue` });
  }

  return record;
};

export const listQueue = async (status: Parameters<typeof listPublicQueue>[0]) => {
  const records = await listPublicQueue(status);

  return records.map((record) => queuedView(record));
};

/** Starts the agent on a queued (or failed) public capture; it opens a pull request. */
export const acceptCapture = async (id: string) => {
  const record = await publicCapture(id);

  if (record.build?.status !== "queued" && record.build?.status !== "failed") {
    throw new ORPCError("CONFLICT", {
      message: `This capture is ${record.build?.status ?? "not queued"}`,
    });
  }

  await startAgentBuild(id, "pull-request");

  return queuedView(await publicCapture(id));
};

export const declineCapture = async (id: string, reason: string | undefined) => {
  const record = await publicCapture(id);

  if (record.build?.status === "building" || record.build?.status === "built") {
    throw new ORPCError("CONFLICT", { message: `This capture is already ${record.build.status}` });
  }

  await saveBuild({ builder: "agent", captureId: id, error: reason ?? null, status: "declined" });

  return queuedView(await publicCapture(id));
};

const buildCover = async (component: SubmissionRecord["component"]) => {
  const key = componentFileKey(
    component.userId,
    component.slug,
    component.build,
    COMPONENT_COVER_FILE,
  );

  const files = await listPathnames(
    componentBuildKey(component.userId, component.slug, component.build),
  );

  return files.includes(key) ? key : null;
};

const submissionView = async ({ component, handle, submission }: SubmissionRecord) => {
  const owner = handle ?? "";

  return {
    component: {
      description: component.description,
      handle: owner,
      id: component.id,
      name: component.name,
      path: componentPath(owner, component.slug),
      previewUrl: await previewUrl(component, owner, component.slug),
      slug: component.slug,
    },
    cover: submission.cover,
    feedback: submission.feedback,
    status: submission.status,
    submittedAt: submission.submittedAt,
    suggestedCover: await buildCover(component),
  } satisfies Submission;
};

export const listReview = async (status: Submission["status"]) => {
  const records = await listSubmissions(status);

  return await Promise.all(records.map(async (record) => await submissionView(record)));
};

/** Features a submission or rejects it with feedback. Only a public component can be featured. */
export const review = async (input: ReviewInput) => {
  const record = await findSubmission(input.componentId);

  if (!record) {
    throw new ORPCError("NOT_FOUND", { message: "No submission for that component" });
  }

  if (input.status === "featured" && record.component.visibility !== "public") {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: "Only a public component can be featured",
    });
  }

  await reviewSubmission(
    input.componentId,
    input.status === "featured"
      ? {
          cover: input.cover ?? record.submission.cover ?? (await buildCover(record.component)),
          feedback: null,
          status: "featured",
        }
      : { cover: record.submission.cover, feedback: input.feedback, status: "rejected" },
  );

  const updated = await findSubmission(input.componentId);

  if (!updated) {
    throw new ORPCError("NOT_FOUND", { message: "No submission for that component" });
  }

  return await submissionView(updated);
};
