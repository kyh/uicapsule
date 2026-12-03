import "server-only";
import {
  AGENT_BUILDS_PER_MONTH,
  ANONYMOUS_IDEAS_PER_HOUR,
  IDEA_MAX_COUNT,
  ideaContentType,
  ideaFileKey,
  ideaKey,
  newIdeaId,
} from "@repo/contract/idea/idea-schema";
import type { CreateIdeaInput, PrepareIdeaInput } from "@repo/contract/idea/idea-schema";
import type { SavedIdea } from "@repo/contract/idea/idea-contract";
import { ORPCError } from "@orpc/server";

import { startAgentBuild } from "../build/agent-build.ts";
import { requireHandle } from "../component/component-publish.ts";
import type { Publisher } from "../component/component-publish.ts";
import { deletePrefix, listPathnames } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { listRequestIssues } from "../github/github-issue.ts";
import { fileIdeaIssue } from "./idea-issue.ts";
import {
  countAgentBuildsSince,
  countOwnIdeas,
  deleteOwnIdea,
  findOwnIdea,
  insertIdea,
  listOwnIdeas,
} from "./idea-store.ts";
import { ideaView } from "./idea-view.ts";

/** Who is saving: the signed-in account, from a session or an MCP access token. */
export interface Owner {
  id: string;
  role?: string | null | undefined;
}

const isAdmin = (owner: Owner) => owner.role === "admin";

const notFound = (id: string) =>
  new ORPCError("NOT_FOUND", { message: `No idea ${id} on this account` });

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
export const prepareIdea = async (
  owner: Owner | null,
  input: PrepareIdeaInput,
  headers: Headers,
) => {
  if (owner === null) {
    await spendAnonymousWrite(headers, ANONYMOUS_IDEAS_PER_HOUR);
  } else if (!isAdmin(owner) && (await countOwnIdeas(owner.id)) >= IDEA_MAX_COUNT) {
    throw new ORPCError("FORBIDDEN", {
      message: `An account can keep up to ${IDEA_MAX_COUNT} ideas. Delete some first.`,
    });
  }

  const id = newIdeaId();

  const uploads = await Promise.all(
    input.files.map(async ({ name, size }) => {
      const contentType = ideaContentType(name) ?? "application/octet-stream";
      const pathname = ideaFileKey(owner?.id ?? null, id, name);

      return { contentType, name, url: await signedUploadUrl({ contentType, pathname, size }) };
    }),
  );

  return { id, uploads };
};

/**
 * Saves an idea once every file it names is uploaded under its id: into the owner's account, or,
 * for a visitor or an admin, into a GitHub issue. A filled honeypot answers as if filed and keeps
 * nothing.
 */
export const createIdea = async (owner: Owner | null, input: CreateIdeaInput) => {
  if (owner === null && input.website !== undefined && input.website !== "") {
    return { issueUrl: "", savedTo: "github" } satisfies SavedIdea;
  }

  const prefix = ideaKey(owner?.id ?? null, input.id);
  const stored = new Set(input.files.length === 0 ? [] : await listPathnames(prefix));
  const missing = input.files.filter((name) => !stored.has(`${prefix}/${name}`));

  if (missing.length > 0) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: `Upload these files first: ${missing.join(", ")}`,
    });
  }

  if (owner === null || isAdmin(owner)) {
    const issue = await fileIdeaIssue(prefix, input, owner === null ? "visitor" : "admin");

    return { issueUrl: issue.html_url, savedTo: "github" } satisfies SavedIdea;
  }

  const row = await insertIdea({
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
    throw new ORPCError("CONFLICT", { message: "This idea is already saved" });
  }

  return { idea: await getIdea(owner, row.id), savedTo: "account" } satisfies SavedIdea;
};

/** The account's ideas, newest first. */
export const listIdeas = async (owner: Owner) => {
  const rows = await listOwnIdeas(owner.id);

  return rows.map((row) => ideaView(row));
};

/** An admin's ideas live as the repo's open `request` issues, so that is what they read back; nobody else has any. */
export const listRequestIdeas = async (owner: Owner) =>
  isAdmin(owner) ? await listRequestIssues() : [];

export const getIdea = async (owner: Owner, id: string) => {
  const row = await findOwnIdea(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  return ideaView(row);
};

/** Deletes an idea's row, then its files. */
export const removeIdea = async (owner: Owner, id: string) => {
  if (!(await deleteOwnIdea(owner.id, id))) {
    throw notFound(id);
  }

  await deletePrefix(ideaKey(owner.id, id));

  return { id };
};

/** Has the UICapsule agent build one of the account's ideas into the account, within its quota. */
export const buildIdea = async (owner: Publisher, id: string) => {
  requireHandle(owner.username);

  const row = await findOwnIdea(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  if (row.build?.status === "building" || row.build?.status === "built") {
    throw new ORPCError("CONFLICT", { message: `This idea is already ${row.build.status}` });
  }

  if ((await countAgentBuildsSince(owner.id, startOfMonth())) >= AGENT_BUILDS_PER_MONTH) {
    throw new ORPCError("FORBIDDEN", {
      message: `The UICapsule agent builds ${AGENT_BUILDS_PER_MONTH} ideas per account a month. Build this one with your own agent over MCP.`,
    });
  }

  await startAgentBuild(id);

  return await getIdea(owner, id);
};
