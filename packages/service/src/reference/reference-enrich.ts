import "server-only";
import {
  referenceContentType,
  referenceFileKey,
  referenceKey,
} from "@repo/contract/reference/reference-schema";
import type { CreateReferenceInput } from "@repo/contract/reference/reference-schema";

import { indexReference } from "../search/index-reference.ts";
import { assetsUrl, deletePrefix } from "../storage/blob.ts";
import { describeReference } from "./reference-describe.ts";
import { fillSet } from "./reference-fill.ts";
import type { FillableRow } from "./reference-fill.ts";
import {
  fallbackName,
  firstFilled,
  importMedia,
  learnedFrom,
  readSource,
} from "./reference-import.ts";
import { findOwnReference, listOwnTags, moveReference } from "./reference-store.ts";
import type { SourcePost } from "./sources/source.ts";
import { storedVideoSheets, videoSheets } from "./video-sheets.ts";

/** A save its workflow run fills in: what was asked for, and the row as the save inserted it. */
export interface EnrichableSave {
  readonly input: CreateReferenceInput;
  readonly saved: FillableRow;
  readonly userId: string;
}

interface Found {
  described: Awaited<ReturnType<typeof describeReference>>;
  files: string[];
  post: SourcePost | null;
}

const MAX_DESCRIBE_IMAGES = 4;

const MAX_DESCRIBE_VIDEOS = 2;

const STORED_READ_TIMEOUT_MS = 10_000;

const readStored = async (userId: string, id: string, name: string) => {
  try {
    const response = await fetch(`${assetsUrl()}/${referenceFileKey(userId, id, name)}`, {
      signal: AbortSignal.timeout(STORED_READ_TIMEOUT_MS),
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

const imagesOf = async ({ input, userId }: EnrichableSave, files: string[]) => {
  const names = files
    .filter((name) => referenceContentType(name)?.startsWith("image/") === true)
    .slice(0, MAX_DESCRIBE_IMAGES);

  const read = await Promise.all(
    names.map(async (name) => await readStored(userId, input.id, name)),
  );

  return read.filter((image) => image !== null);
};

const videoKeys = ({ input, userId }: EnrichableSave, files: string[]) =>
  files.flatMap((name) =>
    referenceContentType(name)?.startsWith("video/") === true
      ? [referenceFileKey(userId, input.id, name)]
      : [],
  );

const sheetsOf = async (save: EnrichableSave, files: string[]) => {
  const read = await Promise.all(
    videoKeys(save, files).slice(0, MAX_DESCRIBE_VIDEOS).map(storedVideoSheets),
  );

  return read.flatMap((sheets) =>
    sheets === null ? [] : [sheets.overview, ...(sheets.moment === null ? [] : [sheets.moment])],
  );
};

const settle = async (
  { input, userId }: EnrichableSave,
  status: "failed" | "ready",
  values: Parameters<typeof moveReference>[3],
) => {
  if (await moveReference(userId, input.id, status, values)) {
    return;
  }

  if (!(await findOwnReference(userId, input.id))) {
    await deletePrefix(referenceKey(userId, input.id));
  }
};

const startEnriching = async ({ input, userId }: EnrichableSave) => {
  "use step";

  if (await moveReference(userId, input.id, "enriching")) {
    return true;
  }

  const kept = await findOwnReference(userId, input.id);

  return kept?.reference.status === "enriching";
};

const readSaved = async ({ input }: EnrichableSave) => {
  "use step";

  return await readSource(input);
};

readSaved.maxRetries = 2;

const bringMedia = async ({ input, userId }: EnrichableSave, post: SourcePost | null) => {
  "use step";

  return input.files.length > 0
    ? input.files
    : await importMedia({ maxBytes: null, userId }, input, post);
};

bringMedia.maxRetries = 2;

const cutVideo = async (key: string) => {
  "use step";

  await videoSheets(key);
};

cutVideo.maxRetries = 1;

const lookAtReference = async (save: EnrichableSave, post: SourcePost | null, files: string[]) => {
  "use step";

  const { input, userId } = save;

  const learned = learnedFrom(input, post);
  const tagLists = await listOwnTags(userId);

  return await describeReference({
    author: input.author?.name ?? learned.author?.name ?? null,
    description: input.description,
    existingTags: [...new Set(tagLists.flat())],
    html: input.source?.html ?? null,
    images: await imagesOf(save, files),
    link: input.links[0] ?? null,
    name: input.name,
    pageUrl: input.source?.url ?? null,
    sheets: await sheetsOf(save, files),
    sourceText: learned.text,
    sourceTitle: learned.title,
  });
};

const settleReady = async (save: EnrichableSave, { described, files, post }: Found) => {
  "use step";

  const { input, saved } = save;
  const learned = learnedFrom(input, post);

  await settle(
    save,
    "ready",
    fillSet(saved, {
      author: learned.author,
      description: firstFilled(input.description, described?.description, learned.text),
      files,
      name: firstFilled(input.name, described?.name, fallbackName(input, learned)),
      post: learned.post,
      tags: input.tags.length > 0 ? input.tags : (described?.tags ?? []),
      visualDescription: described?.description ?? null,
      visualTags: described?.visualTags ?? [],
    }),
  );
};

const indexForSearch = async ({ input }: EnrichableSave) => {
  "use step";

  await indexReference(input.id);
};

const settleFailed = async (save: EnrichableSave, files: string[]) => {
  "use step";

  await settle(save, "failed", { files });
};

/**
 * What happens to a save after it is answered, as a workflow: each step's result is stored as it
 * finishes, and a step that breaks runs again, so a deploy or a function's time limit never strands
 * a save.
 *
 * 1. `startEnriching`: `saved` → `enriching`.
 * 2. `readSaved`: reads what the link or captured post says. No media.
 * 3. `bringMedia`: stores a link-only save's images and videos.
 * 4. `cutVideo`, once per video: cuts it into sheets of timed stills, kept beside it, since the model
 *    and most agents see images only. It decodes strangers' files, so it is a step apart: one that
 *    takes its process down costs the save its sheets, nothing else.
 * 5. `lookAtReference`: has the model name, describe and tag what it sees, motion included.
 * 6. `settleReady`: writes what was found, the model's name, note and tags only where the save left
 *    them empty and its description always, and moves to `ready`.
 * 7. `indexForSearch`: puts it in the search index, settled or failed.
 *
 * Steps 2 to 5 are optional: one that still breaks after its retries finds nothing, and the save
 * settles with the rest. When 1 or 6 does, `settleFailed` moves it to `failed`. Any step may run
 * twice, so each is safe to repeat: a move runs only from the status before it, and an import writes
 * the same files again. A reference deleted meanwhile has what this stored removed. Start it with
 * `start` from `workflow/api`; never call it.
 */
export const enrichReference = async (save: EnrichableSave) => {
  "use workflow";

  let { files } = save.input;

  try {
    if (!(await startEnriching(save))) {
      return;
    }

    const post = await readSaved(save).catch(() => null);
    files = await bringMedia(save, post).catch(() => files);

    await Promise.all(
      videoKeys(save, files).map(async (key) => {
        await cutVideo(key).catch(() => null);
      }),
    );

    const described = await lookAtReference(save, post, files).catch(() => null);

    await settleReady(save, { described, files, post });
  } catch {
    await settleFailed(save, files);
  }

  await indexForSearch(save).catch(() => null);
};
