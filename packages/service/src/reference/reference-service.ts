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
  UpdateReferenceInput,
} from "@repo/contract/reference/reference-schema";
import type { LinkPreview, SavedReference } from "@repo/contract/reference/reference-contract";
import { ORPCError } from "@orpc/server";

import { startAgentBuild } from "../build/agent-build.ts";
import { requireHandle } from "../component/component-publish.ts";
import type { Publisher } from "../component/component-publish.ts";
import { assetsUrl, deletePrefix, listPathnames, putFile } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { linkMedia, previewLink } from "./link-preview.ts";
import { describeReference } from "./reference-describe.ts";
import { fileReferenceIssue } from "./reference-issue.ts";
import {
  countAgentBuildsSince,
  countOwnReferences,
  deleteOwnReference,
  findOwnReference,
  insertReference,
  listOwnReferences,
  listOwnTags,
  updateOwnReference,
} from "./reference-store.ts";
import { referenceSummary, referenceView } from "./reference-view.ts";
import { readTweet, tweetFiles, tweetId } from "./tweet.ts";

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

const ACCOUNT_IMPORT_BYTES = 32 * 1024 * 1024;

const ISSUE_IMPORT_BYTES = 10 * 1024 * 1024;

const MAX_DESCRIBE_IMAGES = 4;

const UPLOAD_READ_TIMEOUT_MS = 10_000;

interface StoredFile {
  body: Buffer;
  contentType: string;
  name: string;
}

interface Imported {
  author: { name: string; url: string } | null;
  files: StoredFile[];
  text: string;
  title: string;
}

const firstFilled = (...values: (string | null | undefined)[]) =>
  values.find((value) => value !== undefined && value !== null && value !== "") ?? "";

const store = async (userId: string | null, id: string, files: StoredFile[]) => {
  await Promise.all(
    files.map(async (file) => {
      await putFile(referenceFileKey(userId, id, file.name), file.body, file.contentType);
    }),
  );

  return files;
};

const importTweet = async (userId: string | null, id: string, link: string, limit: number) => {
  const tweet = await readTweet(link);
  const [firstLine = ""] = tweet.text.split("\n");

  return {
    author: tweet.author ? { name: tweet.author.name, url: tweet.author.url } : null,
    files: await store(userId, id, await tweetFiles(tweet, limit)),
    text: tweet.text.slice(0, 2000),
    title: firstFilled(firstLine.trim(), `${tweet.author?.name ?? "A post"} on X`),
  } satisfies Imported;
};

const importPage = async (userId: string | null, id: string, link: string) => {
  const preview = await previewLink(link);
  const media = await linkMedia(preview);

  return {
    author: preview.author,
    files: media ? await store(userId, id, [media]) : [],
    text: preview.description,
    title: preview.title,
  } satisfies Imported;
};

const orNull = async (work: () => Promise<Imported>) => {
  try {
    return await work();
  } catch (error) {
    console.error("[reference] link import failed", error instanceof Error ? error.message : error);

    return null;
  }
};

const importFromLink = async (
  userId: string | null,
  input: CreateReferenceInput,
  limit: number,
) => {
  const [link] = input.links;

  if (link === undefined) {
    return null;
  }

  const tweet =
    tweetId(link) === null
      ? null
      : await orNull(async () => await importTweet(userId, input.id, link, limit));

  if (tweet !== null && tweet.files.length > 0) {
    return tweet;
  }

  if (userId === null) {
    return tweet;
  }

  const page = await orNull(async () => await importPage(userId, input.id, link));

  if (tweet === null) {
    return page;
  }

  return { ...tweet, files: page?.files ?? [] } satisfies Imported;
};

const importForVisitor = async (input: CreateReferenceInput, headers: Headers | undefined) => {
  const [link] = input.links;

  if (
    headers === undefined ||
    input.files.length > 0 ||
    link === undefined ||
    tweetId(link) === null
  ) {
    return null;
  }

  try {
    await spendAnonymousWrite(headers, ANONYMOUS_REFERENCES_PER_HOUR * 2);
  } catch {
    return null;
  }

  return await importFromLink(null, input, ISSUE_IMPORT_BYTES);
};

const fallbackName = (input: CreateReferenceInput, imported: Imported | null) => {
  if (imported !== null && imported.title !== "") {
    return imported.title.slice(0, 80);
  }

  const page = input.source?.url ?? input.links[0];

  try {
    return page === undefined ? "Untitled reference" : `Saved from ${new URL(page).hostname}`;
  } catch {
    return "Untitled reference";
  }
};

const readUpload = async (userId: string, id: string, name: string) => {
  try {
    const response = await fetch(`${assetsUrl()}/${referenceFileKey(userId, id, name)}`, {
      signal: AbortSignal.timeout(UPLOAD_READ_TIMEOUT_MS),
    });

    if (!response.ok) {
      return null;
    }

    return {
      body: Buffer.from(await response.arrayBuffer()),
      contentType: referenceContentType(name) ?? "",
    };
  } catch {
    return null;
  }
};

const imagesOf = async (userId: string, input: CreateReferenceInput, imported: Imported | null) => {
  if (imported !== null) {
    return imported.files.filter((file) => file.contentType.startsWith("image/"));
  }

  const names = input.files
    .filter((name) => referenceContentType(name)?.startsWith("image/") === true)
    .slice(0, MAX_DESCRIBE_IMAGES);

  const read = await Promise.all(
    names.map(async (name) => await readUpload(userId, input.id, name)),
  );

  return read.filter((image) => image !== null);
};

const describeFor = async (
  owner: Owner,
  input: CreateReferenceInput,
  imported: Imported | null,
) => {
  const tagLists = await listOwnTags(owner.id);

  return await describeReference({
    author: input.author?.name ?? imported?.author?.name ?? null,
    description: input.description,
    existingTags: [...new Set(tagLists.flat())],
    html: input.source?.html ?? null,
    images: await imagesOf(owner.id, input, imported),
    link: input.links[0] ?? null,
    name: input.name,
    pageUrl: input.source?.url ?? null,
    sourceText: imported?.text ?? "",
    sourceTitle: imported?.title ?? "",
  });
};

const completeFields = async (
  owner: Owner,
  input: CreateReferenceInput,
  imported: Imported | null,
) => {
  const needed = input.name === "" || input.description === "" || input.tags.length === 0;
  const described = needed ? await describeFor(owner, input, imported) : null;

  return {
    description: firstFilled(input.description, described?.description, imported?.text),
    name: firstFilled(input.name, described?.name, fallbackName(input, imported)),
    tags: input.tags.length > 0 ? input.tags : (described?.tags ?? []),
  };
};

const fileWithMedia = async (prefix: string, request: CreateReferenceInput) => {
  try {
    return await fileReferenceIssue(prefix, request);
  } catch (error) {
    console.error(
      "[reference] request with imported media failed; filing the link alone",
      error instanceof Error ? error.message : error,
    );
    await deletePrefix(prefix);

    return null;
  }
};

const fileForVisitor = async (
  prefix: string,
  input: CreateReferenceInput,
  headers: Headers | undefined,
) => {
  const imported = await importForVisitor(input, headers);

  const request = {
    ...input,
    author: input.author ?? imported?.author ?? undefined,
    description: firstFilled(input.description, imported?.text),
    name: firstFilled(input.name, fallbackName(input, imported)),
  };

  const withMedia =
    imported === null || imported.files.length === 0
      ? null
      : await fileWithMedia(prefix, { ...request, files: imported.files.map((file) => file.name) });

  const issue = withMedia ?? (await fileReferenceIssue(prefix, request));

  return { issueUrl: issue.html_url, savedTo: "github" } satisfies SavedReference;
};

const saveForOwner = async (owner: Owner, input: CreateReferenceInput) => {
  const imported =
    input.files.length === 0 ? await importFromLink(owner.id, input, ACCOUNT_IMPORT_BYTES) : null;

  const fields = await completeFields(owner, input, imported);
  const { source } = input;

  const row = await insertReference({
    author: input.author ?? imported?.author ?? null,
    description: fields.description,
    files: imported === null ? input.files : imported.files.map((file) => file.name),
    html: source?.html ?? null,
    id: input.id,
    links: input.links,
    name: fields.name,
    pageUrl: source?.url ?? null,
    selector: source?.selector ?? null,
    spec: source?.spec ?? null,
    tags: fields.tags,
    userId: owner.id,
  });

  if (!row) {
    throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
  }

  return {
    reference: await getReference(owner, row.id),
    savedTo: "account",
  } satisfies SavedReference;
};

/**
 * Saves a reference once every file it names is uploaded under its id: into the owner's account
 * (every signed-in account, the admin's too), or, for a visitor, into a GitHub issue. A filled
 * honeypot answers as if filed and keeps nothing. Saved with links and no files, the first link
 * brings its media, author and text (every photo and video of an X post). A signed-in save's empty
 * name, note and tags are then filled by a small vision model reading what it shows, the same
 * whichever client saved it.
 */
export const createReference = async (
  owner: Owner | null,
  input: CreateReferenceInput,
  headers?: Headers,
) => {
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

  return owner === null
    ? await fileForVisitor(prefix, input, headers)
    : await saveForOwner(owner, input);
};

const tweetPreview = async (url: string) => {
  const tweet = await readTweet(url);
  const [firstLine = ""] = tweet.text.split("\n");
  const photo = tweet.media.find((media) => media.type === "photo");
  const moving = tweet.media.find((media) => media.type !== "photo");

  return {
    author: tweet.author ? { name: tweet.author.name, url: tweet.author.url } : null,
    description: tweet.text.replaceAll(/\s+/gu, " ").slice(0, 2000),
    image: photo?.sources[0] ?? moving?.poster ?? null,
    title: (firstLine.trim() || `${tweet.author?.name ?? "A post"} on X`).slice(0, 80),
    url: tweet.url,
    video: moving?.sources[0] ?? null,
  } satisfies LinkPreview;
};

/** Reads a link's page for the save form: its title, note, author and media (an X post's from the post itself). */
export const previewReferenceLink = async (url: string) => {
  try {
    if (tweetId(url) !== null) {
      const tweet = await tweetPreview(url).catch(() => null);

      if (tweet !== null) {
        return tweet;
      }
    }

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
