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

import { findOwnCapture, saveBuild } from "../capture/capture-store";
import { assetsUrl, deletePrefix } from "../storage/blob";
import { signedUploadUrl } from "../storage/upload";
import {
  countComponents,
  deleteOwnComponent,
  findOwnComponent,
  findOwnRecord,
  isCompleteBuild,
  listOwnRecords,
  setVisibility,
  submitForReview,
  upsertComponent,
  uploadedFiles,
  withdrawSubmission,
} from "./component-store";
import { revalidateFeatured } from "./component-showcase";
import type { ComponentRecord } from "./component-store";
import { previewUrl } from "./preview-key";

/** Most components one account may publish. */
export const MAX_COMPONENTS_PER_USER = 100;

/** Who is publishing: the signed-in account, from a session or an MCP access token. */
export interface Publisher {
  id: string;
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

const ownView = async (handle: string, { component, submission }: ComponentRecord) =>
  ({
    build: component.build,
    description: component.description,
    handle,
    name: component.name,
    path: componentPath(handle, component.slug),
    previewUrl: await previewUrl(component, handle, component.slug),
    slug: component.slug,
    submission: submission && { feedback: submission.feedback, status: submission.status },
    tags: component.tags,
    updatedAt: component.updatedAt,
    visibility: component.visibility,
  }) satisfies OwnComponent;

const ownRecord = async (publisher: Publisher, slug: string) => {
  const record = await findOwnRecord(publisher.id, slug);

  if (!record) {
    throw new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });
  }

  return record;
};

/** Starts a build: checks the account may publish the slug, and names the build's public URL. */
export const startBuild = async (publisher: Publisher, slug: string) => {
  requireHandle(publisher.username);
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
 * Naming the capture it was built from marks that capture built, by `builder`.
 */
export const publishBuild = async (
  publisher: Publisher,
  input: PublishInput,
  builder: "agent" | "owner" = "owner",
) => {
  const handle = requireHandle(publisher.username);
  await assertQuota(publisher.id, input.slug);

  if (input.captureId !== undefined && !(await findOwnCapture(publisher.id, input.captureId))) {
    throw new ORPCError("NOT_FOUND", { message: `No capture ${input.captureId} on this account` });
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
    captureId: input.captureId ?? null,
    description: input.description,
    name: input.name,
    slug: input.slug,
    tags: input.tags,
    userId: publisher.id,
  });

  if (input.captureId !== undefined) {
    await saveBuild({ builder, captureId: input.captureId, componentId: row.id, status: "built" });
  }

  return await ownView(handle, await ownRecord(publisher, input.slug));
};

/** The account's content components, newest first; none until it has a username to publish under. */
export const listPublished = async (publisher: Publisher) => {
  const handle = publisher.username ?? "";

  if (handle === "") {
    return [];
  }

  const records = await listOwnRecords(publisher.id);

  return await Promise.all(records.map(async (record) => await ownView(handle, record)));
};

/** Makes a component public or private. Going private withdraws it from review and the gallery. */
export const changeVisibility = async (
  publisher: Publisher,
  slug: string,
  visibility: "private" | "public",
) => {
  const handle = requireHandle(publisher.username);
  const record = await ownRecord(publisher, slug);
  await setVisibility(record.component.id, visibility);

  if (visibility === "private") {
    await withdrawSubmission(record.component.id);
    revalidateFeatured();
  }

  return await ownView(handle, await ownRecord(publisher, slug));
};

/** Asks for a public component to be featured. A rejected one may be submitted again. */
export const submitComponent = async (publisher: Publisher, slug: string) => {
  const handle = requireHandle(publisher.username);
  const record = await ownRecord(publisher, slug);

  if (record.component.visibility !== "public") {
    throw new ORPCError("PRECONDITION_FAILED", {
      message: "Make the component public before submitting it",
    });
  }

  await submitForReview(record.component.id);

  return await ownView(handle, await ownRecord(publisher, slug));
};

/** Takes a component down, then deletes every build of it, the live one included. */
export const unpublish = async (publisher: Publisher, slug: string) => {
  if (!(await deleteOwnComponent(publisher.id, slug))) {
    throw new ORPCError("NOT_FOUND", { message: `No published component named ${slug}` });
  }

  revalidateFeatured();
  await deletePrefix(componentSlugKey(publisher.id, slug));

  return { slug };
};
