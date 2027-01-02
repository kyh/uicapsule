import "server-only";
import {
  ANONYMOUS_REFERENCES_PER_HOUR,
  REFERENCE_MAX_COUNT,
  REFERENCE_MAX_TAGS,
  referenceContentType,
  referenceFileKey,
  referenceKey,
  createReferenceSchema,
  newReferenceId,
  saveLinkSchema,
} from "@repo/contract/reference/reference-schema";
import type {
  CreateReferenceInput,
  PrepareReferenceInput,
  SaveLinkInput,
  UpdateReferenceInput,
} from "@repo/contract/reference/reference-schema";
import { linkKey } from "@repo/contract/reference/link-key";
import type {
  LinkPreview,
  Reference,
  SavedReference,
} from "@repo/contract/reference/reference-contract";
import { ORPCError } from "@orpc/server";
import { start as startRun } from "workflow/api";

import { isAdmin, requireUsername } from "../account/account-holder.ts";
import type { AccountHolder } from "../account/account-holder.ts";
import { startAgentBuild } from "../agent-build/agent-build.ts";
import { admitAgentBuild, requireAgentBuildLeft } from "../agent-build/build-quota.ts";
import { deletePrefix, listPathnames } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import { indexReference } from "../search/index-reference.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { enrichReference } from "./reference-enrich.ts";
import type { EnrichableSave } from "./reference-enrich.ts";
import type { FillableRow } from "./reference-fill.ts";
import { capturedOf, fallbackName, firstFilled } from "./reference-import.ts";
import {
  addOwnTags,
  countOwnReferences,
  deleteOwnReference,
  failStranded,
  findOwnReference,
  findOwnReferenceByLink,
  insertReference,
  listOwnReferences,
  moveReference,
  updateOwnReference,
} from "./reference-store.ts";
import { referenceSummary, referenceView } from "./reference-view.ts";
import { fileForVisitor } from "./reference-visitor.ts";
import { readLink } from "./sources/read-link.ts";
import type { SourcePost } from "./sources/source.ts";

/** Who is saving without an account: a visitor, known only by its request's headers. */
export interface Visitor {
  readonly headers: Headers;
  readonly kind: "visitor";
}

const isVisitor = (saver: AccountHolder | Visitor): saver is Visitor =>
  "kind" in saver && saver.kind === "visitor";

const notFound = (id: string) =>
  new ORPCError("NOT_FOUND", { message: `No reference ${id} on this account` });

const accountFull = () =>
  new ORPCError("FORBIDDEN", {
    message: `An account can keep up to ${REFERENCE_MAX_COUNT} references. Delete some first.`,
  });

const requireRoom = async (owner: AccountHolder) => {
  if (!isAdmin(owner) && (await countOwnReferences(owner.id)) >= REFERENCE_MAX_COUNT) {
    throw accountFull();
  }
};

const admitSaved = async (owner: AccountHolder, row: { createdAt: Date; id: string }) => {
  if (
    isAdmin(owner) ||
    (await countOwnReferences(owner.id, { upTo: row })) <= REFERENCE_MAX_COUNT
  ) {
    return;
  }

  await deleteOwnReference(owner.id, row.id);
  throw accountFull();
};

/**
 * Starts a save: checks the owner's quota, then hands out an id and URLs. A visitor's save with
 * files spends an upload here; what it files is counted in `createReference`, once per request
 * filed, since the URLs stay good for more than one.
 */
export const prepareReference = async (
  owner: AccountHolder | null,
  input: PrepareReferenceInput,
  headers: Headers,
) => {
  if (owner !== null) {
    await requireRoom(owner);
  } else if (input.files.length > 0) {
    await spendAnonymousWrite(headers, ANONYMOUS_REFERENCES_PER_HOUR, "upload");
  }

  const id = newReferenceId();

  const uploads = await Promise.all(
    input.files.map(async ({ name, size }) => {
      const contentType = referenceContentType(name) ?? "application/octet-stream";
      const pathname = referenceFileKey(owner?.id ?? null, id, name);

      return {
        contentType,
        name,
        url: await signedUploadUrl({ contentType, owner: owner?.id ?? null, pathname, size }),
      };
    }),
  );

  return { id, uploads };
};

const readReference = async (owner: AccountHolder, id: string) => {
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

/** Starts the workflow run that fills a save in, which outlives the request that saved it. */
export type Enrich = (save: EnrichableSave) => Promise<void>;

const enrichInBackground: Enrich = async (save) => {
  await startRun(enrichReference, [save], { experimental_retention: 0 });
};

const enrichOrFail = async (save: EnrichableSave, enrich: Enrich) => {
  try {
    await enrich(save);
  } catch (error) {
    console.error(
      "[reference] enriching didn't start",
      error instanceof Error ? error.message : error,
    );
    await moveReference(save.userId, save.input.id, "failed");
    await indexReference(save.input.id);
  }
};

const saveForOwner = async (owner: AccountHolder, input: CreateReferenceInput, enrich: Enrich) => {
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

  const row = await insertOwn({
    ...saved,
    files: input.files,
    status: "saved",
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
    await admitSaved(owner, row);
    await enrichOrFail({ input, saved, userId: owner.id }, enrich);

    return { existing: false, reference: await readReference(owner, row.id) };
  }

  const kept = key === null ? undefined : await findOwnReferenceByLink(owner.id, key);

  if (!kept) {
    throw new ORPCError("CONFLICT", { message: "This reference is already saved" });
  }

  return { existing: true, reference: await readReference(owner, kept.id) };
};

const addTags = async (owner: AccountHolder, kept: Reference, tags: string[]) => {
  const added = tags.filter((tag) => !kept.tags.includes(tag));

  if (added.length === 0) {
    return { added, reference: kept };
  }

  const tagged = await addOwnTags(owner.id, kept.id, added);

  if (tagged) {
    await indexReference(kept.id);
  }

  const reference = await readReference(owner, kept.id);

  if (!tagged) {
    throw new ORPCError("BAD_REQUEST", {
      message: `This is already in your references, which keep at most ${REFERENCE_MAX_TAGS} tags each. Remove some of its tags first, or save without new ones.`,
    });
  }

  return { added, reference };
};

/**
 * Saves a reference once every file it names is uploaded under its id: into the owner's account
 * (every signed-in account, the admin's too), or, for a visitor, into a GitHub issue. A filled
 * honeypot answers as if filed and keeps nothing. An account's save returns at once, `saved`; a
 * workflow run (`enrichReference`) moves it to `enriching`, then `ready` (or `failed`): saved with links and no files, the first link brings its
 * media (every photo and video of an X post), author and text; then a small vision model looks at
 * it, the same whichever client saved it: what it saw is kept for search (`visualDescription`), and
 * fills an empty name, note and tags.
 * What the extension captured off the page (`source.post`) is kept as it came and fills blanks
 * first. A link-only save (no files, no picked element) is kept once per page (`linkKey`, settled
 * by the `(user, link_key)` unique index even for two saves at once), so one of a page the account
 * already keeps returns that reference with any of `tags` it lacked added, as `saveLink` does; two
 * captures of one page stay two. A visitor's request is filed once its media is in, since its issue carries it, and every one
 * filed spends its hourly allowance, however often its upload URLs are used. An account at its
 * cap is refused, the check made after the row is written so racing saves can't overshoot it.
 */
export const createReference = async (
  saver: AccountHolder | Visitor,
  input: CreateReferenceInput,
  {
    enrich = enrichInBackground,
    fileRequest = fileForVisitor,
    listFiles = listPathnames,
  }: {
    enrich?: Enrich;
    fileRequest?: typeof fileForVisitor;
    listFiles?: typeof listPathnames;
  } = {},
) => {
  if (isVisitor(saver) && input.website !== undefined && input.website !== "") {
    return { issueUrl: "", savedTo: "github" } satisfies SavedReference;
  }

  const prefix = referenceKey(isVisitor(saver) ? null : saver.id, input.id);
  const stored = new Set(input.files.length === 0 ? [] : await listFiles(prefix));
  const missing = input.files.filter((name) => !stored.has(`${prefix}/${name}`));

  if (missing.length > 0) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: `Upload these files first: ${missing.join(", ")}`,
    });
  }

  if (isVisitor(saver)) {
    await spendAnonymousWrite(saver.headers, ANONYMOUS_REFERENCES_PER_HOUR);

    return await fileRequest(prefix, input);
  }

  const saved = await saveForOwner(saver, input, enrich);

  const { reference } = saved.existing ? await addTags(saver, saved.reference, input.tags) : saved;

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
 * (`linkKey`), however it was saved, comes back as it is, filed under any of `tags` it lacked, or
 * the save is refused when they would take it past the tags a reference holds;
 * otherwise it is saved like any link-only reference, at once and `saved`, with what the extension
 * read off the post (`post`) as its captured post, and the same workflow run as every other
 * save brings its media, author and text and fills its blank name, note and tags.
 */
export const saveLink = async (
  owner: AccountHolder,
  request: SaveLinkInput,
  { enrich = enrichInBackground }: { enrich?: Enrich } = {},
) => {
  const input = saveLinkSchema.parse(request);
  const key = linkKey(input.url);

  if (key === null) {
    throw new ORPCError("BAD_REQUEST", { message: "That isn't a web link" });
  }

  const found = await findOwnReferenceByLink(owner.id, key);

  if (found) {
    const kept = await addTags(owner, await readReference(owner, found.id), input.tags);

    return { ...kept, existing: true };
  }

  const saved = await saveForOwner(
    owner,
    createReferenceSchema.parse({
      author: input.author,
      description: input.description,
      files: [],
      id: newReferenceId(),
      links: [input.url],
      name: input.name ?? "",
      source: input.post === undefined ? undefined : { post: input.post, url: input.url },
      tags: input.tags,
    }),
    enrich,
  );

  if (!saved.existing) {
    return { ...saved, added: input.tags };
  }

  return { ...(await addTags(owner, saved.reference, input.tags)), existing: true };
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

/**
 * Changes a reference's name, note, author, tags or who may see it; a field left out stays as it is.
 * A public one shows on its owner's profile, so it needs a username.
 */
export const updateReference = async (owner: AccountHolder, input: UpdateReferenceInput) => {
  const { author, description, id, name, tags, visibility } = input;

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

  if (visibility !== undefined) {
    if (visibility === "public") {
      requireUsername(owner);
    }

    values.visibility = visibility;
  }

  if (Object.keys(values).length === 0) {
    return await readReference(owner, id);
  }

  if (!(await updateOwnReference(owner.id, id, values))) {
    throw notFound(id);
  }

  if (Object.keys(values).some((field) => field !== "visibility")) {
    await indexReference(id);
  }

  return await readReference(owner, id);
};

/** The account's references, newest first, with its stranded saves and builds failed first. */
export const listReferences = async (owner: AccountHolder) => {
  await failStranded(owner.id);
  const rows = await listOwnReferences(owner.id);

  return rows.map((row) => referenceView(row));
};

/** The account's references, newest first, as light as a list needs them. */
export const listReferenceSummaries = async (owner: AccountHolder) => {
  const references = await listReferences(owner);

  return references.map(referenceSummary);
};

/** One of the account's references, with its stranded saves and builds failed first. */
export const getReference = async (owner: AccountHolder, id: string) => {
  await failStranded(owner.id);

  return await readReference(owner, id);
};

const sweepDeletedReference = async (prefix: string, deleteFiles: typeof deletePrefix) => {
  try {
    await deleteFiles(prefix);
  } catch (error) {
    console.error("[reference] files may be left for deleted reference", prefix, error);
  }
};

/**
 * Deletes a reference's files, then its row, so a failed Blob delete keeps the reference to delete
 * again rather than orphan its files. The files are swept once more after the row goes, for one its
 * workflow run stored in between; the reference is already gone, so a failure there is only logged.
 */
export const removeReference = async (
  owner: AccountHolder,
  id: string,
  { deleteFiles = deletePrefix }: { deleteFiles?: typeof deletePrefix } = {},
) => {
  if (!(await findOwnReference(owner.id, id))) {
    throw notFound(id);
  }

  const prefix = referenceKey(owner.id, id);

  await deleteFiles(prefix);
  await deleteOwnReference(owner.id, id);
  await sweepDeletedReference(prefix, deleteFiles);

  return { id };
};

/**
 * Starts a new UICapsule agent build of one of the account's references, beside any it already has:
 * each is its own component (or pull request). A user's builds into their account,
 * within its monthly quota; an admin's builds into a pull request on the repo, with no quota and
 * no username needed, since nothing is published to the account.
 */
export const buildReference = async (
  owner: AccountHolder,
  id: string,
  { start = startAgentBuild }: { start?: typeof startAgentBuild } = {},
) => {
  const admin = isAdmin(owner);

  if (!admin) {
    requireUsername(owner);
  }

  if (!(await findOwnReference(owner.id, id))) {
    throw notFound(id);
  }

  if (admin) {
    await start(owner.id, id, "repository");
  } else {
    await requireAgentBuildLeft(owner.id);
    await start(owner.id, id, "account", admitAgentBuild(owner.id));
  }

  return await getReference(owner, id);
};
