import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import {
  newComponentBuild,
  componentBuildKey,
  componentContentType,
  componentFileKey,
  componentPath,
  componentSlugKey,
} from "@repo/contract/component/component-schema";
import type { CreateUploadInput, PublishInput } from "@repo/contract/component/component-schema";
import { ORPCError } from "@orpc/server";

import type { OwnComponent } from "@repo/contract/component/component-contract";

import { getDb } from "@repo/db/drizzle-client";

import { hasUsername, requireUsername } from "../account/account-holder.ts";
import type { AccountHolder } from "../account/account-holder.ts";
import { settleBuild } from "../build/settle-build.ts";
import {
  findBuildOfComponent,
  findOwnReference,
  insertBuild,
} from "../reference/reference-store.ts";
import { assetsUrl, deletePrefix } from "../storage/blob.ts";
import { signedUploadUrl } from "../storage/upload.ts";
import {
  claimUsername,
  countComponents,
  deleteOwnComponent,
  findOwnComponent,
  isCompleteBuild,
  listOwnComponents,
  setVisibility,
  upsertComponent,
  uploadedFiles,
} from "./component-store.ts";
import type { ComponentRecord } from "./component-store.ts";
import { previewUrl } from "./preview-key.ts";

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
    (await countComponents(userId)) >= MAX_COMPONENTS_PER_USER
  ) {
    throw overQuota();
  }
};

/** A component as its owner, and the admin, see it. */
export const componentView = async (handle: string, component: ComponentRecord) =>
  ({
    build: component.build,
    createdAt: component.createdAt,
    description: component.description,
    handle,
    name: component.name,
    path: componentPath(handle, component.slug),
    previewUrl: await previewUrl(component, handle, component.slug),
    slug: component.slug,
    tags: component.tags,
    updatedAt: component.updatedAt,
    visibility: component.visibility,
  }) satisfies OwnComponent;

const ownRecord = async (publisher: AccountHolder, slug: string) => {
  const record = await findOwnComponent(publisher.id, slug);

  if (!record) {
    throw new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });
  }

  return record;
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
 * Starts a build: checks the account may publish the slug, and names the build's public URL. An
 * account with no username yet claims `username` first, since every URL it publishes names one.
 */
export const startBuild = async (publisher: AccountHolder, slug: string, username?: string) => {
  requireUsername(await withUsername(publisher, username));
  await assertQuota(publisher.id, slug);
  const build = newComponentBuild();

  return { assetBase: `${assetsUrl()}/${componentBuildKey(publisher.id, slug, build)}`, build };
};

/** One signed upload URL per file of the build, skipping files already uploaded. */
export const createUploads = async (publisher: AccountHolder, input: CreateUploadInput) => {
  requireUsername(publisher);
  await assertQuota(publisher.id, input.slug);

  const buildKey = componentBuildKey(publisher.id, input.slug, input.build);
  const existing = await uploadedFiles(buildKey);

  const uploads = await Promise.all(
    input.files
      .filter((file) => !existing.has(file.path))
      .map(async ({ path, size }) => {
        const contentType = componentContentType(path) ?? "application/octet-stream";
        const pathname = componentFileKey(publisher.id, input.slug, input.build, path);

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
 * Writes a publish's component and its ready build in one transaction. If `agentBuildId` already
 * ended (the agent reported a failure first), the conflict rolls the component back too. A
 * component past the account's cap, counted in order with the ones created before it, is refused
 * and rolled back the same way, so two first publishes at once can't both slip under it.
 * `confirm` runs last, before the commit, and refuses the publish by throwing.
 */
export const recordPublish = async (
  publisherId: string,
  input: Pick<PublishInput, "build" | "description" | "name" | "referenceId" | "slug" | "tags">,
  agentBuildId?: string,
  confirm?: () => Promise<void>,
) => {
  await getDb().transaction(async (tx) => {
    const row = await upsertComponent(
      {
        build: input.build,
        referenceId: input.referenceId ?? null,
        description: input.description,
        name: input.name,
        slug: input.slug,
        tags: input.tags,
        userId: publisherId,
      },
      tx,
    );

    if ((await countComponents(publisherId, { upTo: row }, tx)) > MAX_COMPONENTS_PER_USER) {
      throw overQuota();
    }

    if (agentBuildId !== undefined) {
      await settleBuild(agentBuildId, "ready", { componentId: row.id }, tx);
    } else if (
      input.referenceId !== undefined &&
      !(await findBuildOfComponent(input.referenceId, row.id, tx))
    ) {
      await insertBuild(
        {
          builder: "owner",
          componentId: row.id,
          referenceId: input.referenceId,
          status: "ready",
          target: "account",
          userId: publisherId,
        },
        tx,
      );
    }

    await confirm?.();
  });
};

/**
 * Points the slug at a fully uploaded build, creating the component, private, on first publish.
 * Naming the reference it was built from records a ready build of that reference: the UICapsule
 * agent's own (`agentBuildId`, which this ends), or else a new one by the owner's agent, unless a
 * build of the reference already published this component. The component and its build are
 * written together: an agent build that already ended leaves the component as it was. The files are
 * checked again before the commit, since an `unpublish` may have deleted them meanwhile: the publish
 * is then refused with nothing written, as it is when they can't be listed in time. The transaction holds
 * the database's one write lock by then, so an `unpublish` that deletes them after the check takes
 * the component down only once it is committed, and finds it.
 */
export const publishBuild = async (
  publisher: AccountHolder,
  input: PublishInput,
  agentBuildId?: string,
  { listFiles = uploadedFiles }: { listFiles?: typeof uploadedFiles } = {},
) => {
  const handle = requireUsername(publisher);
  await assertQuota(publisher.id, input.slug);

  if (
    input.referenceId !== undefined &&
    !(await findOwnReference(publisher.id, input.referenceId))
  ) {
    throw new ORPCError("NOT_FOUND", {
      message: `No reference ${input.referenceId} on this account`,
    });
  }

  const buildKey = componentBuildKey(publisher.id, input.slug, input.build);

  if (!isCompleteBuild(await listFiles(buildKey))) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message:
        "That build is not fully uploaded: index.js, index.css and source/preview.tsx are required",
    });
  }

  await recordPublish(publisher.id, input, agentBuildId, async () => {
    const files = await Promise.race([listFiles(buildKey), sleep(RECHECK_LIMIT_MS, null)]);

    if (files === null) {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "Checking this build's files took too long, so nothing was published. Try again.",
      });
    }

    if (!isCompleteBuild(files)) {
      throw new ORPCError("CONFLICT", {
        message: `${input.slug} was deleted while this build was being published. Start a new publish.`,
      });
    }
  });

  return await componentView(handle, await ownRecord(publisher, input.slug));
};

/** The account's content components, newest first; none until it has a username to publish under. */
export const listPublished = async (publisher: AccountHolder) => {
  if (!hasUsername(publisher)) {
    return [];
  }

  const records = await listOwnComponents(publisher.id);

  return await Promise.all(
    records.map(async (record) => await componentView(publisher.username, record)),
  );
};

/** Makes a component public or private. */
export const changeVisibility = async (
  publisher: AccountHolder,
  slug: string,
  visibility: "private" | "public",
) => {
  const handle = requireUsername(publisher);
  const record = await ownRecord(publisher, slug);
  await setVisibility(record.id, visibility);

  return await componentView(handle, await ownRecord(publisher, slug));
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
  if (!(await deleteOwnComponent(publisher.id, slug))) {
    throw new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });
  }

  const slugKey = componentSlugKey(publisher.id, slug);
  const deleted = await deleteFiles(slugKey);

  const builds = deleted.flatMap((pathname) => pathname.slice(slugKey.length + 1).split("/", 1));

  await deleteOwnComponent(publisher.id, slug, [...new Set(builds)]);

  return { slug };
};
