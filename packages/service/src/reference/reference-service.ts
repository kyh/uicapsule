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
import type { CapturedPost } from "@repo/contract/reference/captured-post";
import { linkFallbackName, linkKey } from "@repo/contract/reference/link-key";
import type { LinkPreview, SavedReference } from "@repo/contract/reference/reference-contract";
import { ORPCError } from "@orpc/server";
import { waitUntil } from "@vercel/functions";

import { startAgentBuild } from "../build/agent-build.ts";
import { requireHandle } from "../component/component-publish.ts";
import type { Publisher } from "../component/component-publish.ts";
import { assetsUrl, deletePrefix, listPathnames } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { describeReference } from "./reference-describe.ts";
import { fillSet } from "./reference-fill.ts";
import type { FillableRow } from "./reference-fill.ts";
import { fileReferenceIssue } from "./reference-issue.ts";
import {
  countAgentBuildsSince,
  countOwnReferences,
  deleteOwnReference,
  moveReference,
  findOwnReference,
  findOwnReferenceByLink,
  insertReference,
  listOwnReferences,
  listOwnTags,
  updateOwnReference,
} from "./reference-store.ts";
import { referenceSummary, referenceView } from "./reference-view.ts";
import { fromCaptured, toCaptured } from "./sources/captured.ts";
import { pageSource } from "./sources/page-source.ts";
import { readLink, sourceFor } from "./sources/read-link.ts";
import { mediaFiles } from "./sources/source.ts";
import type { SourceFile, SourcePost } from "./sources/source.ts";
import { storeFiles } from "./store-files.ts";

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

const ISSUE_IMPORT_BYTES = 10 * 1024 * 1024;

const MAX_DESCRIBE_IMAGES = 4;

const UPLOAD_READ_TIMEOUT_MS = 10_000;

interface Imported {
  author: { name: string; url: string } | null;
  files: SourceFile[];
  post: CapturedPost | null;
  text: string;
  title: string;
}

const firstFilled = (...values: (string | null | undefined)[]) =>
  values.find((value) => value !== undefined && value !== null && value !== "") ?? "";

const orNull = async <T>(what: string, work: () => Promise<T>) => {
  try {
    return await work();
  } catch (error) {
    console.error(`[reference] ${what} failed`, error instanceof Error ? error.message : error);

    return null;
  }
};

const capturedOf = (input: CreateReferenceInput) => input.source?.post ?? null;

const importedFrom = (post: SourcePost, files: SourceFile[], captured: CapturedPost | null) =>
  ({
    author: captured?.author ?? post.author,
    files,
    post: captured ?? toCaptured(post),
    text: firstFilled(captured?.text, post.text).slice(0, 2000),
    title: firstFilled(captured?.title, post.title),
  }) satisfies Imported;

const pageMedia = async (post: SourcePost, link: string, maxBytes: number | null) => {
  if (post.source === "page") {
    return [];
  }

  const page = await orNull("page read", async () => await pageSource.read(new URL(link)));

  return page === null ? [] : await mediaFiles(page, maxBytes);
};

const importFromLink = async (
  userId: string | null,
  input: CreateReferenceInput,
  maxBytes: number | null,
) => {
  const [link] = input.links;
  const captured = capturedOf(input);

  if (link === undefined) {
    return null;
  }

  return await orNull("link import", async () => {
    const post = await readLink(link);
    let files = await mediaFiles(post, maxBytes);

    if (files.length === 0 && captured !== null) {
      files = await mediaFiles(fromCaptured(captured), maxBytes);
    }

    if (files.length === 0 && userId !== null) {
      files = await pageMedia(post, link, maxBytes);
    }

    const stored = await storeFiles(files, (name) => referenceFileKey(userId, input.id, name));

    return importedFrom(post, stored, captured);
  });
};

const readAbout = async (input: CreateReferenceInput) => {
  const captured = capturedOf(input);

  if (captured !== null && (captured.text !== "" || captured.author !== null)) {
    return importedFrom(fromCaptured(captured), [], captured);
  }

  const link = input.links[0] ?? input.source?.url;
  const source = link === undefined ? null : sourceFor(link);

  if (link === undefined || source === null || source.name === "page") {
    return null;
  }

  const post = await orNull("link read", async () => await readLink(link));

  return post === null ? null : importedFrom(post, [], captured);
};

const importForVisitor = async (input: CreateReferenceInput, headers: Headers | undefined) => {
  const [link] = input.links;

  if (
    headers === undefined ||
    input.files.length > 0 ||
    link === undefined ||
    (sourceFor(link)?.name ?? "page") === "page"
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
  const title = firstFilled(imported?.title, capturedOf(input)?.title);

  if (title !== "") {
    return title.slice(0, 80);
  }

  const page = input.source?.url ?? input.links[0];

  return page === undefined ? "Untitled reference" : linkFallbackName(page);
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
  if (input.files.length === 0) {
    const images: { body: Buffer; contentType: string }[] = [];

    for (const file of imported?.files ?? []) {
      if (Buffer.isBuffer(file.body) && file.contentType.startsWith("image/")) {
        images.push({ body: file.body, contentType: file.contentType });
      }
    }

    return images;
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

  const described = needed
    ? await orNull("describe", async () => await describeFor(owner, input, imported))
    : null;

  return {
    description: firstFilled(input.description, described?.description, imported?.text),
    name: firstFilled(input.name, described?.name, fallbackName(input, imported)),
    tags: input.tags.length > 0 ? input.tags : (described?.tags ?? []),
  };
};

const fileWithImports = async (prefix: string, request: CreateReferenceInput) => {
  try {
    return await fileReferenceIssue(prefix, request, { imported: true });
  } catch (error) {
    await deletePrefix(prefix).catch(() => null);
    throw error;
  }
};

const fileForVisitor = async (
  prefix: string,
  input: CreateReferenceInput,
  headers: Headers | undefined,
) => {
  const imported = await importForVisitor(input, headers);
  const captured = capturedOf(input);

  const request = {
    ...input,
    author: input.author ?? captured?.author ?? imported?.author ?? undefined,
    description: firstFilled(input.description, captured?.text, imported?.text).slice(0, 2000),
    name: firstFilled(input.name, fallbackName(input, imported)),
  };

  const issue =
    imported === null || imported.files.length === 0
      ? await fileReferenceIssue(prefix, request)
      : await fileWithImports(prefix, {
          ...request,
          files: imported.files.map((file) => file.name),
        });

  return { issueUrl: issue.html_url, savedTo: "github" } satisfies SavedReference;
};

const hasBlanks = (input: CreateReferenceInput) =>
  input.name === "" || input.description === "" || input.tags.length === 0 || !input.author;

const settle = async (
  owner: Owner,
  id: string,
  to: "failed" | "ready",
  values: Parameters<typeof moveReference>[3],
) => {
  if (await moveReference(owner.id, id, { from: "enriching", to }, values)) {
    return;
  }

  if (!(await findOwnReference(owner.id, id))) {
    await deletePrefix(referenceKey(owner.id, id));
  }
};

const failToStart = async (owner: Owner, id: string) => {
  await moveReference(owner.id, id, { from: "saved", to: "failed" }).catch(() => null);
  await moveReference(owner.id, id, { from: "enriching", to: "failed" }).catch(() => null);
};

const enrichReference = async (owner: Owner, input: CreateReferenceInput, saved: FillableRow) => {
  try {
    if (!(await moveReference(owner.id, input.id, { from: "saved", to: "enriching" }))) {
      return;
    }
  } catch (error) {
    console.error("[reference] enriching failed", error instanceof Error ? error.message : error);
    await failToStart(owner, input.id);

    return;
  }

  const imported = await orNull("enriching", async () =>
    input.files.length === 0 ? await importFromLink(owner.id, input, null) : await readAbout(input),
  );

  const files = input.files.length > 0 ? null : (imported?.files ?? []).map((file) => file.name);

  try {
    const fields = await completeFields(owner, input, imported);

    await settle(
      owner,
      input.id,
      "ready",
      fillSet(saved, {
        author: imported?.author ?? null,
        description: fields.description,
        files,
        name: fields.name,
        post: imported?.post ?? null,
        tags: fields.tags,
      }),
    );
  } catch (error) {
    console.error("[reference] enriching failed", error instanceof Error ? error.message : error);
    await settle(
      owner,
      input.id,
      "failed",
      files === null || files.length === 0 ? {} : { files },
    ).catch(() => null);
  }
};

const saveForOwner = async (
  owner: Owner,
  input: CreateReferenceInput,
  key: string | null = null,
) => {
  const { source } = input;
  const captured = capturedOf(input);

  const saved = {
    author: input.author ?? captured?.author ?? null,
    description: firstFilled(input.description, captured?.text).slice(0, 2000),
    name: firstFilled(input.name, fallbackName(input, null)),
    post: captured,
    tags: input.tags,
  } satisfies FillableRow;

  const enrich = input.files.length === 0 || hasBlanks(input);

  const row = await insertReference({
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

  if (!row) {
    return null;
  }

  if (enrich) {
    waitUntil(enrichReference(owner, input, saved));
  }

  return {
    reference: await getReference(owner, row.id),
    savedTo: "account",
  } satisfies SavedReference;
};

/**
 * Saves a reference once every file it names is uploaded under its id: into the owner's account
 * (every signed-in account, the admin's too), or, for a visitor, into a GitHub issue. A filled
 * honeypot answers as if filed and keeps nothing. An account's save returns at once, `saved`; a
 * background step moves it to `enriching`, then `ready` (or `failed`): saved with links and no files, the first link brings its
 * media (every photo and video of an X post, with no size cap), author and text; then a small vision
 * model fills an empty name, note and tags from what it shows, the same whichever client saved it.
 * What the extension captured off the page (`source.post`) is kept as it came and fills blanks
 * first. A visitor's request is filed once its media is in, since its issue carries it.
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

  if (owner === null) {
    return await fileForVisitor(prefix, input, headers);
  }

  const saved = await saveForOwner(owner, input);

  if (!saved) {
    throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
  }

  return saved;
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
 * (`linkKey`) comes back as it is; otherwise it is saved like any link-only reference, at once and
 * `saved`, and the same background step as every other save brings its media, author and text and
 * fills its blank name, note and tags. The `(user, link_key)` unique index settles two saves of one
 * page at once: the one that loses reads back the one that won.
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

  const created = await saveForOwner(
    owner,
    createReferenceSchema.parse({
      description: input.description,
      files: [],
      id: newReferenceId(),
      links: [input.url],
      name: input.name ?? "",
    }),
    key,
  );

  if (created) {
    return { existing: false, reference: created.reference };
  }

  const won = await existing();

  if (won) {
    return won;
  }

  throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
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

  if ((await countAgentBuildsSince(owner.id, startOfMonth())) >= AGENT_BUILDS_PER_MONTH) {
    throw new ORPCError("FORBIDDEN", { message: overQuota });
  }

  await startAgentBuild(owner.id, id, "account", async (build) =>
    (await countAgentBuildsSince(owner.id, startOfMonth(), { upTo: build })) >
    AGENT_BUILDS_PER_MONTH
      ? overQuota
      : null,
  );

  return await getReference(owner, id);
};
