import "server-only";
import {
  referenceContentType,
  referenceFileKey,
  referenceKey,
} from "@repo/contract/reference/reference-schema";
import type { CreateReferenceInput } from "@repo/contract/reference/reference-schema";

import { assetsUrl, deletePrefix } from "../storage/blob.ts";
import { describeReference } from "./reference-describe.ts";
import { fillSet } from "./reference-fill.ts";
import type { FillableRow } from "./reference-fill.ts";
import { fallbackName, firstFilled, importLink, orNull, readAbout } from "./reference-import.ts";
import type { Imported } from "./reference-import.ts";
import { findOwnReference, listOwnTags, moveReference } from "./reference-store.ts";

const MAX_DESCRIBE_IMAGES = 4;

const UPLOAD_READ_TIMEOUT_MS = 10_000;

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
  userId: string,
  input: CreateReferenceInput,
  imported: Imported | null,
) => {
  const tagLists = await listOwnTags(userId);

  return await describeReference({
    author: input.author?.name ?? imported?.author?.name ?? null,
    description: input.description,
    existingTags: [...new Set(tagLists.flat())],
    html: input.source?.html ?? null,
    images: await imagesOf(userId, input, imported),
    link: input.links[0] ?? null,
    name: input.name,
    pageUrl: input.source?.url ?? null,
    sourceText: imported?.text ?? "",
    sourceTitle: imported?.title ?? "",
  });
};

const completeFields = async (
  userId: string,
  input: CreateReferenceInput,
  imported: Imported | null,
) => {
  const needed = input.name === "" || input.description === "" || input.tags.length === 0;

  const described = needed
    ? await orNull("describe", async () => await describeFor(userId, input, imported))
    : null;

  return {
    description: firstFilled(input.description, described?.description, imported?.text),
    name: firstFilled(input.name, described?.name, fallbackName(input, imported)),
    tags: input.tags.length > 0 ? input.tags : (described?.tags ?? []),
  };
};

/** Whether a save has anything for the background step to fill: media to bring, or a blank field. */
export const needsEnriching = (input: CreateReferenceInput) =>
  input.files.length === 0 ||
  input.name === "" ||
  input.description === "" ||
  input.tags.length === 0 ||
  !input.author;

const settle = async (
  userId: string,
  id: string,
  to: "failed" | "ready",
  values: Parameters<typeof moveReference>[3],
) => {
  if (await moveReference(userId, id, { from: "enriching", to }, values)) {
    return;
  }

  if (!(await findOwnReference(userId, id))) {
    await deletePrefix(referenceKey(userId, id));
  }
};

/**
 * A save's background step: moves it `saved` → `enriching`, brings a link-only save's media
 * (or reads what an upload's page says), fills its blank name, note and tags, then settles it
 * `ready`, or `failed` when that broke. Each move is a compare-and-set, so a reference failed as
 * stranded meanwhile stays failed; one deleted meanwhile has what this stored removed.
 */
export const enrichReference = async (
  userId: string,
  input: CreateReferenceInput,
  saved: FillableRow,
) => {
  try {
    if (!(await moveReference(userId, input.id, { from: "saved", to: "enriching" }))) {
      return;
    }
  } catch (error) {
    console.error("[reference] enriching failed", error instanceof Error ? error.message : error);
    await moveReference(userId, input.id, { from: ["saved", "enriching"], to: "failed" }).catch(
      () => null,
    );

    return;
  }

  const imported = await orNull("enriching", async () =>
    input.files.length === 0
      ? await importLink({ maxBytes: null, userId }, input)
      : await readAbout(input),
  );

  const files = input.files.length > 0 ? null : (imported?.files ?? []).map((file) => file.name);

  try {
    const fields = await completeFields(userId, input, imported);

    await settle(
      userId,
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
      userId,
      input.id,
      "failed",
      files === null || files.length === 0 ? {} : { files },
    ).catch(() => null);
  }
};
