import "server-only";
import {
  AGENT_BUILDS_PER_MONTH,
  ANONYMOUS_REFERENCES_PER_HOUR,
  REFERENCE_MAX_COUNT,
  referenceContentType,
  referenceFileKey,
  referenceKey,
  newReferenceId,
} from "@repo/contract/reference/reference-schema";
import type {
  CreateReferenceInput,
  PrepareReferenceInput,
  SaveLinkInput,
  UpdateReferenceInput,
} from "@repo/contract/reference/reference-schema";
import { linkFallbackName, linkKey } from "@repo/contract/reference/link-key";
import type { LinkPreview, SavedReference } from "@repo/contract/reference/reference-contract";
import { ORPCError } from "@orpc/server";

import { startAgentBuild } from "../build/agent-build.ts";
import { requireHandle } from "../component/component-publish.ts";
import type { Publisher } from "../component/component-publish.ts";
import { deletePrefix, listPathnames, putFile } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { linkMedia, previewLink } from "./link-preview.ts";
import { fileReferenceIssue } from "./reference-issue.ts";
import {
  countAgentBuildsSince,
  countOwnReferences,
  deleteOwnReference,
  findOwnReference,
  findOwnReferenceByLink,
  insertReference,
  listOwnReferences,
  setOwnReferenceFiles,
  updateOwnReference,
} from "./reference-store.ts";
import { referenceSummary, referenceView } from "./reference-view.ts";

/** Who is saving: the signed-in account, from a session or an MCP access token. */
export interface Owner {
  id: string;
  role?: string | null | undefined;
}

const isAdmin = (owner: Owner) => owner.role === "admin";

const notFound = (id: string) =>
  new ORPCError("NOT_FOUND", { message: `No reference ${id} on this account` });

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
export const prepareReference = async (
  owner: Owner | null,
  input: PrepareReferenceInput,
  headers: Headers,
) => {
  if (owner === null) {
    await spendAnonymousWrite(headers, ANONYMOUS_REFERENCES_PER_HOUR);
  } else if (!isAdmin(owner) && (await countOwnReferences(owner.id)) >= REFERENCE_MAX_COUNT) {
    throw new ORPCError("FORBIDDEN", {
      message: `An account can keep up to ${REFERENCE_MAX_COUNT} references. Delete some first.`,
    });
  }

  const id = newReferenceId();

  const uploads = await Promise.all(
    input.files.map(async ({ name, size }) => {
      const contentType = referenceContentType(name) ?? "application/octet-stream";
      const pathname = referenceFileKey(owner?.id ?? null, id, name);

      return { contentType, name, url: await signedUploadUrl({ contentType, pathname, size }) };
    }),
  );

  return { id, uploads };
};

const rowFor = (
  userId: string,
  input: CreateReferenceInput,
  imported: Awaited<ReturnType<typeof importFromLink>>,
) => {
  const { source } = input;

  return {
    author: input.author ?? imported?.author ?? null,
    description: input.description,
    files: imported?.files ?? input.files,
    html: source?.html ?? null,
    id: input.id,
    links: input.links,
    name: input.name,
    pageUrl: source?.url ?? null,
    selector: source?.selector ?? null,
    spec: source?.spec ?? null,
    tags: input.tags,
    userId,
  };
};

const importFromLink = async (userId: string, input: CreateReferenceInput) => {
  const [link] = input.links;

  if (link === undefined) {
    return null;
  }

  try {
    const preview = await previewLink(link);
    const media = await linkMedia(preview);

    if (media) {
      await putFile(referenceFileKey(userId, input.id, media.name), media.body, media.contentType);
    }

    return { author: preview.author, files: media ? [media.name] : [] };
  } catch (error) {
    console.error("[reference] link import failed", error instanceof Error ? error.message : error);

    return null;
  }
};

/**
 * Saves a reference once every file it names is uploaded under its id: into the owner's account
 * (every signed-in account, the admin's too), or, for a visitor, into a GitHub issue. A filled
 * honeypot answers as if filed and keeps nothing.
 */
export const createReference = async (owner: Owner | null, input: CreateReferenceInput) => {
  if (owner === null && input.website !== undefined && input.website !== "") {
    return { issueUrl: "", savedTo: "github" } satisfies SavedReference;
  }

  const prefix = referenceKey(owner?.id ?? null, input.id);
  const stored = new Set(input.files.length === 0 ? [] : await listPathnames(prefix));
  const missing = input.files.filter((name) => !stored.has(`${prefix}/${name}`));

  if (missing.length > 0) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: `Upload these files first: ${missing.join(", ")}`,
    });
  }

  if (owner === null) {
    const issue = await fileReferenceIssue(prefix, input);

    return { issueUrl: issue.html_url, savedTo: "github" } satisfies SavedReference;
  }

  const imported = input.files.length === 0 ? await importFromLink(owner.id, input) : null;
  const row = await insertReference(rowFor(owner.id, input, imported));

  if (!row) {
    throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
  }

  return {
    reference: await getReference(owner, row.id),
    savedTo: "account",
  } satisfies SavedReference;
};

const readLink = async (url: string) => {
  try {
    return await previewLink(url);
  } catch (error) {
    console.error("[reference] link read failed", error instanceof Error ? error.message : error);

    return null;
  }
};

const storeLinkMedia = async (userId: string, id: string, preview: LinkPreview) => {
  try {
    const media = await linkMedia(preview);

    if (media) {
      await putFile(referenceFileKey(userId, id, media.name), media.body, media.contentType);
      await setOwnReferenceFiles(userId, id, [media.name]);
    }
  } catch (error) {
    console.error("[reference] link import failed", error instanceof Error ? error.message : error);
  }
};

/**
 * Keeps a link in the account, once per page. The account's reference for the same page
 * (`linkKey`) comes back as it is; otherwise a new one is named from the page when no name came
 * with it, saved, and then given the page's video or image. The `(user, link_key)` unique index
 * settles two saves of one page at once: the one that loses reads back the one that won.
 */
export const saveLink = async (owner: Owner, input: SaveLinkInput) => {
  const key = linkKey(input.url);

  if (key === null) {
    throw new ORPCError("BAD_REQUEST", { message: "That isn't a web link" });
  }

  const existing = async () => {
    const found = await findOwnReferenceByLink(owner.id, key);

    return found ? { existing: true, reference: await getReference(owner, found.id) } : null;
  };

  const saved = await existing();

  if (saved) {
    return saved;
  }

  if (!isAdmin(owner) && (await countOwnReferences(owner.id)) >= REFERENCE_MAX_COUNT) {
    throw new ORPCError("FORBIDDEN", {
      message: `An account can keep up to ${REFERENCE_MAX_COUNT} references. Delete some first.`,
    });
  }

  const preview = await readLink(input.url);
  const title = preview?.title.trim().slice(0, 80) ?? "";
  const given = input.name ?? "";
  const name = [given, title].find((candidate) => candidate !== "") ?? linkFallbackName(input.url);

  const row = await insertReference({
    author: preview?.author ?? null,
    description: input.description,
    files: [],
    id: newReferenceId(),
    linkKey: key,
    links: [input.url],
    name,
    tags: [],
    userId: owner.id,
  });

  if (!row) {
    const won = await existing();

    if (won) {
      return won;
    }

    throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
  }

  if (preview) {
    await storeLinkMedia(owner.id, row.id, preview);
  }

  return { existing: false, reference: await getReference(owner, row.id) };
};

/** Reads a link's page for the save form: its title, note, author and media. */
export const previewReferenceLink = async (url: string) => {
  try {
    return await previewLink(url);
  } catch (error) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        error instanceof Error
          ? `Couldn't read that link: ${error.message}`
          : "Couldn't read that link",
    });
  }
};

/** Changes a reference's name, note, author or tags; a field left out stays as it is. */
export const updateReference = async (owner: Owner, input: UpdateReferenceInput) => {
  const { author, description, id, name, tags } = input;

  const values: Parameters<typeof updateOwnReference>[2] = {};

  if (author !== undefined) {
    values.author = author !== null && (author.name !== "" || author.url !== "") ? author : null;
  }

  if (description !== undefined) {
    values.description = description;
  }

  if (name !== undefined) {
    values.name = name;
  }

  if (tags !== undefined) {
    values.tags = tags;
  }

  if (Object.keys(values).length === 0) {
    return await getReference(owner, id);
  }

  if (!(await updateOwnReference(owner.id, id, values))) {
    throw notFound(id);
  }

  return await getReference(owner, id);
};

/** The account's references, newest first. */
export const listReferences = async (owner: Owner) => {
  const rows = await listOwnReferences(owner.id);

  return rows.map((row) => referenceView(row));
};

/** The account's references, newest first, as light as a list needs them. */
export const listReferenceSummaries = async (owner: Owner) => {
  const references = await listReferences(owner);

  return references.map(referenceSummary);
};

export const getReference = async (owner: Owner, id: string) => {
  const row = await findOwnReference(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  return referenceView(row);
};

/** Deletes a reference's row, then its files. */
export const removeReference = async (owner: Owner, id: string) => {
  if (!(await deleteOwnReference(owner.id, id))) {
    throw notFound(id);
  }

  await deletePrefix(referenceKey(owner.id, id));

  return { id };
};

/**
 * Has the UICapsule agent build one of the account's references. A user's builds into their account,
 * within its monthly quota; an admin's builds into a pull request on the repo, with no quota and
 * no username needed, since nothing is published to the account.
 */
export const buildReference = async (owner: Publisher, id: string) => {
  const admin = isAdmin(owner);

  if (!admin) {
    requireHandle(owner.username);
  }

  const row = await findOwnReference(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  if (row.build?.status === "building" || row.build?.status === "built") {
    throw new ORPCError("CONFLICT", { message: `This reference is already ${row.build.status}` });
  }

  if (!admin && (await countAgentBuildsSince(owner.id, startOfMonth())) >= AGENT_BUILDS_PER_MONTH) {
    throw new ORPCError("FORBIDDEN", {
      message: `The UICapsule agent builds ${AGENT_BUILDS_PER_MONTH} references per account a month. Build this one with your own agent over MCP.`,
    });
  }

  await startAgentBuild(id, admin ? "repository" : "account");

  return await getReference(owner, id);
};
