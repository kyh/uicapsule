import "server-only";
import {
  AGENT_BUILDS_PER_MONTH,
  ANONYMOUS_REFERENCES_PER_HOUR,
  REFERENCE_MAX_COUNT,
  referenceContentType,
  referenceFileKey,
  referenceKey,
  createReferenceSchema,
  newReferenceId,
} from "@repo/contract/reference/reference-schema";
import type {
  CreateReferenceInput,
  PrepareReferenceInput,
  SaveLinkInput,
  UpdateReferenceInput,
} from "@repo/contract/reference/reference-schema";
import { linkKey } from "@repo/contract/reference/link-key";
import type { LinkPreview, SavedReference } from "@repo/contract/reference/reference-contract";
import { ORPCError } from "@orpc/server";
import { waitUntil } from "@vercel/functions";

import { startAgentBuild } from "../build/agent-build.ts";
import { requireHandle } from "../component/component-publish.ts";
import type { Publisher } from "../component/component-publish.ts";
import { deletePrefix, listPathnames } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { enrichReference, needsEnriching } from "./reference-enrich.ts";
import type { FillableRow } from "./reference-fill.ts";
import { capturedOf, fallbackName, firstFilled } from "./reference-import.ts";
import {
  countAgentBuildsSince,
  countOwnReferences,
  deleteOwnReference,
  failStranded,
  findOwnReference,
  findOwnReferenceByLink,
  insertReference,
  listOwnReferences,
  updateOwnReference,
} from "./reference-store.ts";
import { referenceSummary, referenceView } from "./reference-view.ts";
import { fileForVisitor } from "./reference-visitor.ts";
import { readLink } from "./sources/read-link.ts";
import type { SourcePost } from "./sources/source.ts";

/** Who is saving: the signed-in account, from a session or an MCP access token. */
export interface Owner {
  id: string;
  role?: string | null | undefined;
}

/** Who is saving without an account: a visitor, known only by its request's headers. */
export interface Visitor {
  readonly headers: Headers;
  readonly kind: "visitor";
}

const isVisitor = (saver: Owner | Visitor): saver is Visitor =>
  "kind" in saver && saver.kind === "visitor";

const isAdmin = (owner: Owner) => owner.role === "admin";

const notFound = (id: string) =>
  new ORPCError("NOT_FOUND", { message: `No reference ${id} on this account` });

const startOfMonth = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

const requireRoom = async (owner: Owner) => {
  if (!isAdmin(owner) && (await countOwnReferences(owner.id)) >= REFERENCE_MAX_COUNT) {
    throw new ORPCError("FORBIDDEN", {
      message: `An account can keep up to ${REFERENCE_MAX_COUNT} references. Delete some first.`,
    });
  }
};

/** How many builds the UICapsule agent has left for an account this month, and when that resets. */
export const agentBuildsLeft = async (userId: string, now = new Date()) => {
  await failStranded(userId, now.getTime());
  const used = await countAgentBuildsSince(userId, startOfMonth(now));

  return {
    left: Math.max(0, AGENT_BUILDS_PER_MONTH - used),
    perMonth: AGENT_BUILDS_PER_MONTH,
    resetsAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  };
};

/**
 * Starts a save: checks the owner's quota, then hands out an id and URLs. A visitor's save spends
 * its allowance here only when it has files to upload; one without files spends it in
 * `createReference`, which it can reach without this step.
 */
export const prepareReference = async (
  owner: Owner | null,
  input: PrepareReferenceInput,
  headers: Headers,
) => {
  if (owner !== null) {
    await requireRoom(owner);
  } else if (input.files.length > 0) {
    await spendAnonymousWrite(headers, ANONYMOUS_REFERENCES_PER_HOUR);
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

const readReference = async (owner: Owner, id: string) => {
  const row = await findOwnReference(owner.id, id);

  if (!row) {
    throw notFound(id);
  }

  return referenceView(row);
};

const pageKeyOf = (input: CreateReferenceInput) => {
  const [link] = input.links;

  const picked =
    firstFilled(input.source?.selector, input.source?.html) !== "" ||
    input.source?.spec !== undefined;

  return input.files.length > 0 || picked || link === undefined ? null : linkKey(link);
};

const insertOwn = async (values: Parameters<typeof insertReference>[0]) => {
  try {
    return await insertReference(values);
  } catch (error) {
    if (await findOwnReference(values.userId, values.id)) {
      throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
    }

    throw error;
  }
};

const saveForOwner = async (owner: Owner, input: CreateReferenceInput) => {
  const { source } = input;
  const captured = capturedOf(input);
  const key = pageKeyOf(input);

  const saved = {
    author: input.author ?? captured?.author ?? null,
    description: firstFilled(input.description, captured?.text).slice(0, 2000),
    name: firstFilled(input.name, fallbackName(input, null)),
    post: captured,
    tags: input.tags,
  } satisfies FillableRow;

  const enrich = needsEnriching(input);

  const row = await insertOwn({
    ...saved,
    files: input.files,
    status: enrich ? "saved" : "ready",
    html: source?.html ?? null,
    id: input.id,
    linkKey: key,
    links: input.links,
    pageUrl: source?.url ?? null,
    selector: source?.selector ?? null,
    spec: source?.spec ?? null,
    userId: owner.id,
  });

  if (row) {
    if (enrich) {
      waitUntil(enrichReference(owner.id, input, saved));
    }

    return { existing: false, reference: await readReference(owner, row.id) };
  }

  const kept = key === null ? undefined : await findOwnReferenceByLink(owner.id, key);

  if (!kept) {
    throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
  }

  return { existing: true, reference: await readReference(owner, kept.id) };
};

/**
 * Saves a reference once every file it names is uploaded under its id: into the owner's account
 * (every signed-in account, the admin's too), or, for a visitor, into a GitHub issue. A filled
 * honeypot answers as if filed and keeps nothing. An account's save returns at once, `saved`; a
 * background step moves it to `enriching`, then `ready` (or `failed`): saved with links and no files, the first link brings its
 * media (every photo and video of an X post), author and text; then a small vision
 * model fills an empty name, note and tags from what it shows, the same whichever client saved it.
 * What the extension captured off the page (`source.post`) is kept as it came and fills blanks
 * first. A link-only save (no files, no picked element) is kept once per page (`linkKey`, settled
 * by the `(user, link_key)` unique index even for two saves at once), so one of a page the account
 * already keeps returns that reference, as `saveLink` does; two captures of one page stay two. A
 * visitor's request is filed once its media is in, since its issue carries it.
 */
export const createReference = async (saver: Owner | Visitor, input: CreateReferenceInput) => {
  if (isVisitor(saver) && input.website !== undefined && input.website !== "") {
    return { issueUrl: "", savedTo: "github" } satisfies SavedReference;
  }

  const prefix = referenceKey(isVisitor(saver) ? null : saver.id, input.id);
  const stored = new Set(input.files.length === 0 ? [] : await listPathnames(prefix));
  const missing = input.files.filter((name) => !stored.has(`${prefix}/${name}`));

  if (missing.length > 0) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: `Upload these files first: ${missing.join(", ")}`,
    });
  }

  if (isVisitor(saver)) {
    if (input.files.length === 0) {
      await spendAnonymousWrite(saver.headers, ANONYMOUS_REFERENCES_PER_HOUR);
    }

    return await fileForVisitor(prefix, input, saver.headers);
  }

  await requireRoom(saver);
  const { reference } = await saveForOwner(saver, input);

  return { reference, savedTo: "account" } satisfies SavedReference;
};

const previewOf = (post: SourcePost) => {
  const image = post.media.find((media) => media.kind === "image");
  const video = post.media.find((media) => media.kind === "video");

  return {
    author: post.author,
    description: post.text.replaceAll(/\s+/gu, " ").slice(0, 2000),
    image: image?.sources[0] ?? video?.poster ?? null,
    title: post.title.slice(0, 80),
    url: post.url,
    video: video?.sources[0] ?? null,
  } satisfies LinkPreview;
};

/**
 * Keeps a link in the account, once per page. The account's reference for the same page
 * (`linkKey`), however it was saved, comes back as it is; otherwise it is saved like any link-only
 * reference, at once and `saved`, and the same background step as every other save brings its
 * media, author and text and fills its blank name, note and tags.
 */
export const saveLink = async (owner: Owner, input: SaveLinkInput) => {
  const key = linkKey(input.url);

  if (key === null) {
    throw new ORPCError("BAD_REQUEST", { message: "That isn't a web link" });
  }

  const found = await findOwnReferenceByLink(owner.id, key);

  if (found) {
    return { existing: true, reference: await readReference(owner, found.id) };
  }

  await requireRoom(owner);

  return await saveForOwner(
    owner,
    createReferenceSchema.parse({
      description: input.description,
      files: [],
      id: newReferenceId(),
      links: [input.url],
      name: input.name ?? "",
    }),
  );
};

/** Reads a link for the save form, through its site's source: its title, note, author and media. */
export const previewReferenceLink = async (url: string) => {
  try {
    return previewOf(await readLink(url));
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
    return await readReference(owner, id);
  }

  if (!(await updateOwnReference(owner.id, id, values))) {
    throw notFound(id);
  }

  return await readReference(owner, id);
};

/** The account's references, newest first, with its stranded saves and builds failed first. */
export const listReferences = async (owner: Owner) => {
  await failStranded(owner.id);
  const rows = await listOwnReferences(owner.id);

  return rows.map((row) => referenceView(row));
};

/** The account's references, newest first, as light as a list needs them. */
export const listReferenceSummaries = async (owner: Owner) => {
  const references = await listReferences(owner);

  return references.map(referenceSummary);
};

/** One of the account's references, with its stranded saves and builds failed first. */
export const getReference = async (owner: Owner, id: string) => {
  await failStranded(owner.id);

  return await readReference(owner, id);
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
 * Starts a new UICapsule agent build of one of the account's references, beside any it already has:
 * each is its own component (or pull request). A user's builds into their account,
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

  const overQuota = `The UICapsule agent builds ${AGENT_BUILDS_PER_MONTH} references per account a month. Build this one with your own agent over MCP.`;

  if (admin) {
    await startAgentBuild(owner.id, id, "repository");

    return await getReference(owner, id);
  }

  await failStranded(owner.id);

  if ((await countAgentBuildsSince(owner.id, startOfMonth())) >= AGENT_BUILDS_PER_MONTH) {
    throw new ORPCError("FORBIDDEN", { message: overQuota });
  }

  await startAgentBuild(owner.id, id, "account", async (build) =>
    (await countAgentBuildsSince(owner.id, startOfMonth(), { upTo: build })) >
    AGENT_BUILDS_PER_MONTH
      ? overQuota
      : null,
  );

  return await readReference(owner, id);
};
