import "server-only";
import { capturedPostSchema } from "@repo/contract/reference/captured-post";
import { searchableTags } from "@repo/contract/reference/shared-tags";
import { referenceContentType, referenceFileKey } from "@repo/contract/reference/reference-schema";

import { findReferenceRow } from "../reference/reference-store.ts";
import { assetsUrl } from "../storage/blob.ts";
import { defaultIndexing, entryDocument } from "./entry-document.ts";
import type { Indexing } from "./entry-document.ts";
import { catalogSearch } from "./search-store.ts";
import { describeImage } from "./visual.ts";

type Row = NonNullable<Awaited<ReturnType<typeof findReferenceRow>>>;

const IMAGE_TIMEOUT_MS = 10_000;

const hostOf = (url: string | undefined) =>
  url !== undefined && URL.canParse(url) ? new URL(url).hostname.replace(/^www\./u, "") : "";

/** A component or a capture as search reads it: its owner's words, what its source said and what the model saw. */
export const referenceDraft = (row: Row) => {
  const post = capturedPostSchema.safeParse(row.post);
  const tags = searchableTags(row.tags, row.visualTags);

  return {
    description: row.visualDescription ?? "",
    item: {
      addedAt: row.createdAt.toISOString(),
      description: row.description,
      id: row.id,
      installable: false,
      name: row.name,
      slug: row.slug ?? undefined,
      tags,
      words: [
        ...tags,
        row.author?.name ?? "",
        hostOf(row.pageUrl ?? row.links[0]),
        post.success ? post.data.text : "",
      ],
    },
  };
};

const readImage = async (row: Row) => {
  const name = row.files.find((file) =>
    ["image/jpeg", "image/png", "image/webp"].includes(referenceContentType(file) ?? ""),
  );

  if (name === undefined) {
    return { unread: false };
  }

  try {
    const response = await fetch(`${assetsUrl()}/${referenceFileKey(row.userId, row.id, name)}`, {
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });

    if (!response.ok) {
      return { unread: true };
    }

    const { visual } = await describeImage(Buffer.from(await response.arrayBuffer()));

    return { unread: false, visual };
  } catch (error) {
    console.error("[search] image unread", error instanceof Error ? error.message : error);

    return { unread: true };
  }
};

/**
 * Writes one reference to the index. Its image is read once: an entry that has its features keeps
 * them. One whose image can't be read now is written by its words, for the next sync to finish.
 */
export const writeReference = async (
  row: Row,
  indexing: Indexing,
  { patient = false }: { patient?: boolean } = {},
) => {
  const store = catalogSearch();
  const document = await entryDocument(referenceDraft(row), indexing, { patient });

  if (await store.rewrite(document)) {
    return;
  }

  const { unread, visual } = await readImage(row);

  await store.write([{ ...document, digest: unread ? "" : document.digest, visual }]);
};

/**
 * Puts a reference in the search index as it is now. It never throws: one that can't be indexed is
 * still saved or published, and the next index sync picks it up.
 */
export const indexReference = async (id: string, indexing: Indexing = defaultIndexing()) => {
  try {
    const row = await findReferenceRow(id);

    if (row) {
      await writeReference(row, indexing);
    }
  } catch (error) {
    console.error("[search] reference not indexed", error instanceof Error ? error.message : error);
  }
};
