import "server-only";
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

/** Who is publishing: the signed-in account, from a session or an MCP access token. */
export interface Publisher {
  id: string;
  role?: string | null | undefined;
  username?: string | null | undefined;
}

/** The account's username, which its components live under; refused until one is picked. */
export const requireHandle = (username: string | null | undefined) => {
  if (username === undefined || username === null || username === "") {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: "Pick a username first: it is the /u/<username> your components live under",
    });
  }

  return username;
};

const assertQuota = async (userId: string, slug: string) => {
  if (
    !(await findOwnComponent(userId, slug)) &&
    (await countComponents(userId)) >= MAX_COMPONENTS_PER_USER
  ) {
    throw new ORPCError("FORBIDDEN", {
      message: `An account can publish up to ${MAX_COMPONENTS_PER_USER} components`,
    });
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

const ownRecord = async (publisher: Publisher, slug: string) => {
  const record = await findOwnComponent(publisher.id, slug);

  if (!record) {
    throw new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });
  }

  return record;
};

const withUsername = async (publisher: Publisher, username: string | undefined) => {
  if (
    (publisher.username !== undefined &&
      publisher.username !== null &&
      publisher.username !== "") ||
    username === undefined ||
    username === ""
  ) {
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
export const startBuild = async (publisher: Publisher, slug: string, username?: string) => {
  const claimed = await withUsername(publisher, username);
  requireHandle(claimed.username);
  await assertQuota(publisher.id, slug);
  const build = newComponentBuild();

  return { assetBase: `${assetsUrl()}/${componentBuildKey(publisher.id, slug, build)}`, build };
};

/** One signed upload URL per file of the build, skipping files already uploaded. */
export const createUploads = async (publisher: Publisher, input: CreateUploadInput) => {
  requireHandle(publisher.username);
  await assertQuota(publisher.id, input.slug);

  const buildKey = componentBuildKey(publisher.id, input.slug, input.build);
  const existing = await uploadedFiles(buildKey);

  const uploads = await Promise.all(
    input.files
      .filter((file) => !existing.has(file.path))
      .map(async ({ path, size }) => {
        const contentType = componentContentType(path) ?? "application/octet-stream";
        const pathname = componentFileKey(publisher.id, input.slug, input.build, path);

        return { contentType, path, url: await signedUploadUrl({ contentType, pathname, size }) };
      }),
  );

  return { uploads };
};

/**
 * Points the slug at a fully uploaded build, creating the component, private, on first publish.
 * Naming the reference it was built from records a ready build of that reference: the UICapsule
 * agent's own (`agentBuildId`, which this ends), or else a new one by the owner's agent, unless a
 * build of the reference already published this component.
 */
export const publishBuild = async (
  publisher: Publisher,
  input: PublishInput,
  agentBuildId?: string,
) => {
  const handle = requireHandle(publisher.username);
  await assertQuota(publisher.id, input.slug);

  if (
    input.referenceId !== undefined &&
    !(await findOwnReference(publisher.id, input.referenceId))
  ) {
    throw new ORPCError("NOT_FOUND", {
      message: `No reference ${input.referenceId} on this account`,
    });
  }

  const files = await uploadedFiles(componentBuildKey(publisher.id, input.slug, input.build));

  if (!isCompleteBuild(files)) {
    throw new ORPCError("PRECONDITION_FAILED", {
      message:
        "That build is not fully uploaded: index.js, index.css and source/preview.tsx are required",
    });
  }

  const row = await upsertComponent({
    build: input.build,
    referenceId: input.referenceId ?? null,
    description: input.description,
    name: input.name,
    slug: input.slug,
    tags: input.tags,
    userId: publisher.id,
  });

  if (agentBuildId !== undefined) {
    await settleBuild(agentBuildId, "ready", { componentId: row.id });
  } else if (
    input.referenceId !== undefined &&
    !(await findBuildOfComponent(input.referenceId, row.id))
  ) {
    await insertBuild({
      builder: "owner",
      componentId: row.id,
      referenceId: input.referenceId,
      status: "ready",
      target: "account",
      userId: publisher.id,
    });
  }

  return await componentView(handle, await ownRecord(publisher, input.slug));
};

/** The account's content components, newest first; none until it has a username to publish under. */
export const listPublished = async (publisher: Publisher) => {
  const handle = publisher.username ?? "";

  if (handle === "") {
    return [];
  }

  const records = await listOwnComponents(publisher.id);

  return await Promise.all(records.map(async (record) => await componentView(handle, record)));
};

/** Makes a component public or private. */
export const changeVisibility = async (
  publisher: Publisher,
  slug: string,
  visibility: "private" | "public",
) => {
  const handle = requireHandle(publisher.username);
  const record = await ownRecord(publisher, slug);
  await setVisibility(record.id, visibility);

  return await componentView(handle, await ownRecord(publisher, slug));
};

/** Takes a component down, then deletes every build of it, the live one included. */
export const unpublish = async (publisher: Publisher, slug: string) => {
  if (!(await deleteOwnComponent(publisher.id, slug))) {
    throw new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });
  }

  await deletePrefix(componentSlugKey(publisher.id, slug));

  return { slug };
};
