import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import {
  newBundleId,
  bundleKey,
  bundleContentType,
  bundleFileKey,
  componentPath,
  componentSlugKey,
} from "@repo/contract/reference/component-schema";
import type { CreateUploadInput, PublishInput } from "@repo/contract/reference/component-schema";
import type { Visibility } from "@repo/contract/visibility";
import { ORPCError } from "@orpc/server";

import type { OwnComponent } from "@repo/contract/reference/reference-contract";

import { getDb } from "@repo/db/drizzle-client";

import { hasUsername, requireUsername } from "../account/account-holder.ts";
import type { AccountHolder } from "../account/account-holder.ts";
import { findOwnReferenceIds } from "./reference-store.ts";
import { indexReference } from "../search/index-reference.ts";
import { assetsUrl, deletePrefix } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import {
  claimUsername,
  countOwnComponents,
  deleteOwnComponent,
  findOwnComponent,
  isCompleteBundle,
  linkCaptures,
  listOwnComponents,
  setVisibility,
  upsertComponent,
  uploadedFiles,
} from "./component-store.ts";
import type { ComponentRow } from "./component-store.ts";
import { previewUrl } from "./preview-key.ts";
import { settleRun } from "../agent-build/settle-run.ts";

const MAX_COMPONENTS_PER_USER = 100;

// WARNING: keep this well under the 5 seconds another write waits for the lock a publish holds meanwhile.
const RECHECK_LIMIT_MS = 2000;

const overQuota = () =>
  new ORPCError("FORBIDDEN", {
    message: `An account can publish up to ${MAX_COMPONENTS_PER_USER} components`,
  });

const assertQuota = async (userId: string, slug: string) => {
  if (
    !(await findOwnComponent(userId, slug)) &&
    (await countOwnComponents(userId)) >= MAX_COMPONENTS_PER_USER
  ) {
    throw overQuota();
  }
};

const slugTaken = (slug: string) =>
  new ORPCError("CONFLICT", {
    message: `This account already has a component at ${slug}. Publish this one under another slug.`,
  });

/** A published component as its owner, and the admin, see it. */
export const ownComponentView = async (
  handle: string,
  { component, references }: { component: ComponentRow; references: OwnComponent["references"] },
) =>
  ({
    createdAt: component.createdAt,
    description: component.description,
    handle,
    name: component.name,
    path: componentPath(handle, component.slug),
    previewUrl: await previewUrl(component, handle, component.slug),
    references,
    slug: component.slug,
    tags: component.tags,
    updatedAt: component.updatedAt ?? component.createdAt,
    visibility: component.visibility,
  }) satisfies OwnComponent;

const notPublished = (slug: string) =>
  new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });

const readOwnComponent = async (handle: string, publisher: AccountHolder, slug: string) => {
  const components = await listOwnComponents(publisher.id);
  const found = components.find(({ component }) => component.slug === slug);

  if (!found) {
    throw notPublished(slug);
  }

  return await ownComponentView(handle, found);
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
  const bundle = newBundleId();

  return { assetBase: `${assetsUrl()}/${bundleKey(publisher.id, slug, bundle)}`, bundle };
};

/** One signed upload URL per file of the bundle, skipping files already uploaded. */
export const createUploads = async (publisher: AccountHolder, input: CreateUploadInput) => {
  requireUsername(publisher);
  await assertQuota(publisher.id, input.slug);

  const existing = await uploadedFiles(bundleKey(publisher.id, input.slug, input.bundle));

  const uploads = await Promise.all(
    input.files
      .filter((file) => !existing.has(file.path))
      .map(async ({ path, size }) => {
        const contentType = bundleContentType(path) ?? "application/octet-stream";
        const pathname = bundleFileKey(publisher.id, input.slug, input.bundle, path);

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
 * Writes a publish in one transaction: the slug's component, made or pointed at the new bundle, and its
 * links to the captures it was made from. With `runId` the agent run that made it ends with it: a run
 * that already ended (the agent reported a failure first), or a slug another component holds, is a
 * conflict and writes nothing. A component past the account's cap, counted in order with the ones published before it, is refused and rolled back
 * the same way, so two first publishes at once can't both slip under it. `confirm` runs last, before
 * the commit, and refuses the publish by throwing. Returns the published component.
 */
export const recordPublish = async (
  publisherId: string,
  input: PublishInput,
  runId?: string,
  confirm?: () => Promise<void>,
) => {
  const { bundle, description, name, referenceIds, slug, tags } = input;

  return await getDb().transaction(async (tx) => {
    if (runId !== undefined && (await findOwnComponent(publisherId, slug, tx))) {
      throw slugTaken(slug);
    }

    const row = await upsertComponent(
      { bundle, description, name, slug, tags, userId: publisherId },
      tx,
    );

    if (runId !== undefined) {
      await settleRun(runId, "ready", { componentId: row.id }, tx);
    }

    if ((await countOwnComponents(publisherId, { upTo: row }, tx)) > MAX_COMPONENTS_PER_USER) {
      throw overQuota();
    }

    await linkCaptures(row.id, referenceIds, tx);
    await confirm?.();

    return row;
  });
};

/**
 * Points the slug at a fully uploaded bundle, creating its component, private, on first publish, and
 * linking it to every capture it names. The UICapsule agent passes its own run
 * (`runId`), which this ends. The files are checked again before the commit, since an
 * `unpublish` may have deleted them meanwhile: the publish is then refused with nothing written, as
 * it is when they can't be listed in time. The transaction holds the database's one write lock by
 * then, so an `unpublish` that deletes them after the check takes the component down only once it is
 * committed, and finds it.
 */
export const publishComponent = async (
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

  const prefix = bundleKey(publisher.id, input.slug, input.bundle);

  if (!isCompleteBundle(await listFiles(prefix))) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message:
        "That upload is not complete: index.js, index.css and source/preview.tsx are required",
    });
  }

  const published = await recordPublish(publisher.id, input, runId, async () => {
    const files = await Promise.race([listFiles(prefix), sleep(RECHECK_LIMIT_MS, null)]);

    if (files === null) {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "Checking the uploaded files took too long, so nothing was published. Try again.",
      });
    }

    if (!isCompleteBundle(files)) {
      throw new ORPCError("CONFLICT", {
        message: `${input.slug} was deleted while it was being published. Start a new publish.`,
      });
    }
  });

  await indexReference(published.id);

  return await readOwnComponent(handle, publisher, input.slug);
};

/** The account's components, newest first; none until it has a username to publish under. */
export const listPublished = async (publisher: AccountHolder) => {
  if (!hasUsername(publisher)) {
    return [];
  }

  const records = await listOwnComponents(publisher.id);

  return await Promise.all(
    records.map(async (record) => await ownComponentView(publisher.username, record)),
  );
};

/** Makes a component public or private. */
export const changeVisibility = async (
  publisher: AccountHolder,
  slug: string,
  visibility: Visibility,
) => {
  const handle = requireUsername(publisher);
  const record = await findOwnComponent(publisher.id, slug);

  if (!record) {
    throw notPublished(slug);
  }

  await setVisibility(record.id, visibility);

  return await readOwnComponent(handle, publisher, slug);
};

/**
 * Deletes every bundle of a component, the live one included, then takes it down, so a failed Blob
 * delete keeps the component to delete again rather than orphan its files. One published meanwhile
 * comes down too when its files were among those deleted, so no component points at files that are
 * gone, and stays when they were not.
 */
export const unpublish = async (
  publisher: AccountHolder,
  slug: string,
  { deleteFiles = deletePrefix }: { deleteFiles?: typeof deletePrefix } = {},
) => {
  const component = await findOwnComponent(publisher.id, slug);

  if (!component) {
    throw notPublished(slug);
  }

  const slugKey = componentSlugKey(publisher.id, slug);
  const deleted = await deleteFiles(slugKey);

  const bundles = deleted.flatMap((pathname) => pathname.slice(slugKey.length + 1).split("/", 1));

  await deleteOwnComponent(publisher.id, slug, [...new Set([component.bundle, ...bundles])]);

  return { slug };
};
