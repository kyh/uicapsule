import "server-only";
import {
  AGENT_BUILDS_PER_MONTH,
  ANONYMOUS_CAPTURES_PER_HOUR,
  CAPTURE_MAX_COUNT,
  captureContentType,
  captureFileKey,
  captureKey,
  newCaptureId,
} from "@repo/contract/capture/capture-schema";
import type {
  CreateCaptureInput,
  PrepareCaptureInput,
} from "@repo/contract/capture/capture-schema";
import type { SavedCapture } from "@repo/contract/capture/capture-contract";
import { ORPCError } from "@orpc/server";

import { startAgentBuild } from "../build/agent-build.ts";
import { requireHandle } from "../component/component-publish.ts";
import type { Publisher } from "../component/component-publish.ts";
import { deletePrefix, listPathnames } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { fileCaptureIssue } from "./capture-issue.ts";
import {
  countAgentBuildsSince,
  countOwnCaptures,
  deleteOwnCapture,
  findOwnCapture,
  insertCapture,
  listOwnCaptures,
} from "./capture-store.ts";
import { captureView } from "./capture-view.ts";

/** Who is saving: the signed-in account, from a session or an MCP access token. */
export interface Owner {
  id: string;
  role?: string | null | undefined;
}

const isAdmin = (owner: Owner) => owner.role === "admin";

const notFound = (id: string) =>
  new ORPCError("NOT_FOUND", { message: `No capture ${id} on this account` });

const startOfMonth = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/** How many builds the UICapsule agent has left for an account this month, and when that resets. */
export const agentBuildsLeft = async (userId: string, now = new Date()) => {
  const used = await countAgentBuildsSince(userId, startOfMonth(now));

  return {
    left: Math.max(0, AGENT_BUILDS_PER_MONTH - used),
    perMonth: AGENT_BUILDS_PER_MONTH,
    resetsAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  };
};

/** Starts a save: checks the owner's quota or the anonymous allowance, then hands out an id and URLs. */
export const prepareCapture = async (
  owner: Owner | null,
  input: PrepareCaptureInput,
  headers: Headers,
) => {
  if (owner === null) {
    await spendAnonymousWrite(headers, ANONYMOUS_CAPTURES_PER_HOUR);
  } else if (!isAdmin(owner) && (await countOwnCaptures(owner.id)) >= CAPTURE_MAX_COUNT) {
    throw new ORPCError("FORBIDDEN", {
      message: `An account can keep up to ${CAPTURE_MAX_COUNT} captures. Delete some first.`,
    });
  }

  const id = newCaptureId();

  const uploads = await Promise.all(
    input.files.map(async ({ name, size }) => {
      const contentType = captureContentType(name) ?? "application/octet-stream";
      const pathname = captureFileKey(owner?.id ?? null, id, name);

      return { contentType, name, url: await signedUploadUrl({ contentType, pathname, size }) };
    }),
  );

  return { id, uploads };
};

/**
 * Saves a capture once every file it names is uploaded under its id: into the owner's account, or,
 * for a visitor or an admin, into a GitHub issue. A filled honeypot answers as if filed and keeps
 * nothing.
 */
export const createCapture = async (owner: Owner | null, input: CreateCaptureInput) => {
  if (owner === null && input.website !== undefined && input.website !== "") {
    return { issueUrl: "", savedTo: "github" } satisfies SavedCapture;
  }

  const prefix = captureKey(owner?.id ?? null, input.id);
  const stored = new Set(await listPathnames(prefix));
  const missing = input.files.filter((name) => !stored.has(`${prefix}/${name}`));

  if (missing.length > 0) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: `Upload these files first: ${missing.join(", ")}`,
    });
  }

  if (owner === null || isAdmin(owner)) {
    const issue = await fileCaptureIssue(prefix, input);

    return { issueUrl: issue.html_url, savedTo: "github" } satisfies SavedCapture;
  }

  const row = await insertCapture({
    description: input.description,
    files: input.files,
    html: input.source?.html ?? null,
    id: input.id,
    name: input.name,
    pageUrl: input.source?.url ?? null,
    references: input.references,
    selector: input.source?.selector ?? null,
    userId: owner.id,
  });

  if (!row) {
    throw new ORPCError("CONFLICT", { message: "This capture is already saved" });
  }

  return { capture: await getCapture(owner, row.id), savedTo: "account" } satisfies SavedCapture;
};

/** The account's captures, newest first. */
export const listCaptures = async (owner: Owner) => {
  const rows = await listOwnCaptures(owner.id);

  return rows.map((row) => captureView(row));
};

export const getCapture = async (owner: Owner, id: string) => {
  const row = await findOwnCapture(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  return captureView(row);
};

/** Deletes a capture's row, then its files. */
export const removeCapture = async (owner: Owner, id: string) => {
  if (!(await deleteOwnCapture(owner.id, id))) {
    throw notFound(id);
  }

  await deletePrefix(captureKey(owner.id, id));

  return { id };
};

/** Has the UICapsule agent build one of the account's captures into the account, within its quota. */
export const buildCapture = async (owner: Publisher, id: string) => {
  requireHandle(owner.username);

  const row = await findOwnCapture(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  if (row.build?.status === "building" || row.build?.status === "built") {
    throw new ORPCError("CONFLICT", { message: `This capture is already ${row.build.status}` });
  }

  if ((await countAgentBuildsSince(owner.id, startOfMonth())) >= AGENT_BUILDS_PER_MONTH) {
    throw new ORPCError("FORBIDDEN", {
      message: `The UICapsule agent builds ${AGENT_BUILDS_PER_MONTH} captures per account a month. Build this one with your own agent over MCP.`,
    });
  }

  await startAgentBuild(id);

  return await getCapture(owner, id);
};
