import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import {
  newBundleId,
  bundleKey,
  bundleContentType,
  bundleFileKey,
  buildPath,
  buildSlugKey,
} from "@repo/contract/build/build-schema";
import type { CreateUploadInput, PublishInput } from "@repo/contract/build/build-schema";
import type { Visibility } from "@repo/contract/visibility";
import { ORPCError } from "@orpc/server";

import type { OwnBuild } from "@repo/contract/build/build-contract";

import { getDb } from "@repo/db/drizzle-client";

import { hasUsername, requireUsername } from "../account/account-holder.ts";
import type { AccountHolder } from "../account/account-holder.ts";
import { findOwnReferenceIds } from "../reference/reference-store.ts";
import { indexReference } from "../search/index-reference.ts";
import { assetsUrl, deletePrefix } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import {
  claimUsername,
  countOwnBuilds,
  deleteOwnBuild,
  findOwnBuild,
  isCompleteBundle,
  linkCaptures,
  listOwnBuilds,
  setVisibility,
  upsertBuild,
  uploadedFiles,
} from "./build-store.ts";
import type { BuildRow } from "./build-store.ts";
import { previewUrl } from "./preview-key.ts";
import { settleRun } from "./settle-run.ts";

const MAX_BUILDS_PER_USER = 100;

// WARNING: keep this well under the 5 seconds another write waits for the lock a publish holds meanwhile.
const RECHECK_LIMIT_MS = 2000;

const overQuota = () =>
  new ORPCError("FORBIDDEN", {
    message: `An account can publish up to ${MAX_BUILDS_PER_USER} components`,
  });

const assertQuota = async (userId: string, slug: string) => {
  if (
    !(await findOwnBuild(userId, slug)) &&
    (await countOwnBuilds(userId)) >= MAX_BUILDS_PER_USER
  ) {
    throw overQuota();
  }
};

const slugTaken = (slug: string) =>
  new ORPCError("CONFLICT", {
    message: `This account already has a component at ${slug}. Publish this one under another slug.`,
  });

/** A published build as its owner, and the admin, see it. */
export const ownBuildView = async (
  handle: string,
  { build, references }: { build: BuildRow; references: OwnBuild["references"] },
) =>
  ({
    createdAt: build.createdAt,
    description: build.description,
    handle,
    name: build.name,
    path: buildPath(handle, build.slug),
    previewUrl: await previewUrl(build, handle, build.slug),
    references,
    slug: build.slug,
    tags: build.tags,
    updatedAt: build.updatedAt ?? build.createdAt,
    visibility: build.visibility,
  }) satisfies OwnBuild;

const notPublished = (slug: string) =>
  new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });

const readOwnBuild = async (handle: string, publisher: AccountHolder, slug: string) => {
  const builds = await listOwnBuilds(publisher.id);
  const found = builds.find(({ build }) => build.slug === slug);

  if (!found) {
    throw notPublished(slug);
  }

  return await ownBuildView(handle, found);
};

const withUsername = async (publisher: AccountHolder, username: string | undefined) => {
  if (hasUsername(publisher) || username === undefined || username === "") {
    return publisher;
  }

  const claimed = await claimUsername(publisher.id, username);

  if (claimed === undefined || claimed === "") {
    throw new ORPCError("CONFLICT", {
      message: `The username ${username} is taken. Pick another.`,
    });
  }

  return { ...publisher, username: claimed };
};

/**
 * Starts a bundle: checks the account may publish the slug, and names the bundle's public URL. An
 * account with no username yet claims `username` first, since every URL it publishes names one.
 */
export const startBundle = async (publisher: AccountHolder, slug: string, username?: string) => {
  requireUsername(await withUsername(publisher, username));
  await assertQuota(publisher.id, slug);
  const build = newBundleId();

  return { assetBase: `${assetsUrl()}/${bundleKey(publisher.id, slug, build)}`, build };
};

/** One signed upload URL per file of the build, skipping files already uploaded. */
export const createUploads = async (publisher: AccountHolder, input: CreateUploadInput) => {
  requireUsername(publisher);
  await assertQuota(publisher.id, input.slug);

  const existing = await uploadedFiles(bundleKey(publisher.id, input.slug, input.build));

  const uploads = await Promise.all(
    input.files
      .filter((file) => !existing.has(file.path))
      .map(async ({ path, size }) => {
        const contentType = bundleContentType(path) ?? "application/octet-stream";
        const pathname = bundleFileKey(publisher.id, input.slug, input.build, path);

        return {
          contentType,
          path,
          url: await signedUploadUrl({ contentType, owner: publisher.id, pathname, size }),
        };
      }),
  );

  return { uploads };
};

/**
 * Writes a publish in one transaction: the slug's build, made or pointed at the new bundle, and its
 * links to the captures it was made from. With `runId` the agent run that made it ends with it: a run
 * that already ended (the agent reported a failure first), or a slug another build holds, is a
 * conflict and writes nothing. A build past the account's cap, counted in order with the ones published before it, is refused and rolled back
 * the same way, so two first publishes at once can't both slip under it. `confirm` runs last, before
 * the commit, and refuses the publish by throwing. Returns the published build.
 */
export const recordPublish = async (
  publisherId: string,
  input: PublishInput,
  runId?: string,
  confirm?: () => Promise<void>,
) => {
  const { build: bundle, description, name, referenceIds, slug, tags } = input;

  return await getDb().transaction(async (tx) => {
    if (runId !== undefined && (await findOwnBuild(publisherId, slug, tx))) {
      throw slugTaken(slug);
    }

    const row = await upsertBuild(
      { bundle, description, name, slug, tags, userId: publisherId },
      tx,
    );

    if (runId !== undefined) {
      await settleRun(runId, "ready", { componentId: row.id }, tx);
    }

    if ((await countOwnBuilds(publisherId, { upTo: row }, tx)) > MAX_BUILDS_PER_USER) {
      throw overQuota();
    }

    await linkCaptures(row.id, referenceIds, tx);
    await confirm?.();

    return row;
  });
};

/**
 * Points the slug at a fully uploaded bundle, creating its build, private, on first publish, and
 * linking it to every capture it names. The UICapsule agent passes its own run
 * (`runId`), which this ends. The files are checked again before the commit, since an
 * `unpublish` may have deleted them meanwhile: the publish is then refused with nothing written, as
 * it is when they can't be listed in time. The transaction holds the database's one write lock by
 * then, so an `unpublish` that deletes them after the check takes the build down only once it is
 * committed, and finds it.
 */
export const publishBuild = async (
  publisher: AccountHolder,
  input: PublishInput,
  runId?: string,
  { listFiles = uploadedFiles }: { listFiles?: typeof uploadedFiles } = {},
) => {
  const handle = requireUsername(publisher);
  await assertQuota(publisher.id, input.slug);

  const owned = new Set(await findOwnReferenceIds(publisher.id, input.referenceIds));
  const missing = input.referenceIds.find((id) => !owned.has(id));

  if (missing !== undefined) {
    throw new ORPCError("NOT_FOUND", { message: `No reference ${missing} on this account` });
  }

  const prefix = bundleKey(publisher.id, input.slug, input.build);

  if (!isCompleteBundle(await listFiles(prefix))) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message:
        "That build is not fully uploaded: index.js, index.css and source/preview.tsx are required",
    });
  }

  const published = await recordPublish(publisher.id, input, runId, async () => {
    const files = await Promise.race([listFiles(prefix), sleep(RECHECK_LIMIT_MS, null)]);

    if (files === null) {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "Checking this build's files took too long, so nothing was published. Try again.",
      });
    }

    if (!isCompleteBundle(files)) {
      throw new ORPCError("CONFLICT", {
        message: `${input.slug} was deleted while this build was being published. Start a new publish.`,
      });
    }
  });

  await indexReference(published.id);

  return await readOwnBuild(handle, publisher, input.slug);
};

/** The account's components, newest first; none until it has a username to publish under. */
export const listPublished = async (publisher: AccountHolder) => {
  if (!hasUsername(publisher)) {
    return [];
  }

  const records = await listOwnBuilds(publisher.id);

  return await Promise.all(
    records.map(async (record) => await ownBuildView(publisher.username, record)),
  );
};

/** Makes a component public or private. */
export const changeVisibility = async (
  publisher: AccountHolder,
  slug: string,
  visibility: Visibility,
) => {
  const handle = requireUsername(publisher);
  const record = await findOwnBuild(publisher.id, slug);

  if (!record) {
    throw notPublished(slug);
  }

  await setVisibility(record.id, visibility);

  return await readOwnBuild(handle, publisher, slug);
};

/**
 * Takes a component down, then deletes every build of it, the live one included. A build published
 * while its files were being deleted comes down too, so no component points at files that are gone.
 */
export const unpublish = async (
  publisher: AccountHolder,
  slug: string,
  { deleteFiles = deletePrefix }: { deleteFiles?: typeof deletePrefix } = {},
) => {
  if (!(await deleteOwnBuild(publisher.id, slug))) {
    throw notPublished(slug);
  }

  const slugKey = buildSlugKey(publisher.id, slug);
  const deleted = await deleteFiles(slugKey);

  const bundles = deleted.flatMap((pathname) => pathname.slice(slugKey.length + 1).split("/", 1));

  await deleteOwnBuild(publisher.id, slug, [...new Set(bundles)]);

  return { slug };
};
