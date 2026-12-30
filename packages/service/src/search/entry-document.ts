import "server-only";
import { createHash } from "node:crypto";

import { createEmbedder, embeddingModel, gatewayToken } from "./embed.ts";
import type { Embed } from "./embed.ts";
import type { SearchDocument, SearchItem } from "./search-store.ts";

const VERSION = "v1";

const embedNow = createEmbedder({ fetch, token: gatewayToken });

/** What indexing an entry runs on: how it embeds, and whether it can. */
export interface Indexing {
  embed: Embed;
  enabled: boolean;
}

export const defaultIndexing = () =>
  ({ embed: embedNow, enabled: gatewayToken() !== "" }) satisfies Indexing;

const digestOf = (item: SearchItem, description: string, embedded: boolean) =>
  createHash("sha256")
    .update(JSON.stringify([VERSION, item, description, embedded ? embeddingModel : null]))
    .digest("hex");

interface Draft {
  description: string;
  item: SearchItem;
  source: NonNullable<SearchDocument["source"]>;
}

/** The digest an entry has once it is indexed as it is now, embedding included where one can be made. */
export const currentDigest = ({ description, item }: Draft, enabled: boolean) =>
  digestOf(item, description, enabled);

const embedded = async (embed: Indexing["embed"], text: string, patient: boolean) => {
  try {
    return await embed([text], !patient);
  } catch (error) {
    console.error("[search] embedding failed", error instanceof Error ? error.message : error);

    return [];
  }
};

/**
 * An account's entry ready to write. One whose embedding fails is written without it, under a digest
 * the next sync finds out of date, so its words are searchable at once and its meaning later.
 */
export const entryDocument = async (
  { description, item, source }: Draft,
  { embed }: Indexing,
  { patient = false }: { patient?: boolean } = {},
) => {
  const text = [item.name, item.description, ...item.tags, description].filter(Boolean).join(" ");

  const [embedding] = await embedded(embed, text, patient);

  return {
    description,
    digest: digestOf(item, description, embedding !== undefined),
    embedding,
    embeddingModel: embedding && embeddingModel,
    item,
    source,
  } satisfies SearchDocument;
};
