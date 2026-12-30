import { spendHourlyAllowance } from "@repo/service/hourly-allowance";
import { embeddingModel } from "@repo/service/search/embed";
import { catalogSearch } from "@repo/service/search/search-store";
import type { SearchScope, SearchStore } from "@repo/service/search/search-store";
import { describeImage, fromHex } from "@repo/service/search/visual";
import { z } from "zod";
import { buildMetaSchema, coverStillKey } from "../builds/build-schema.ts";
import { assetUrl } from "../assets.ts";

import { gateway } from "./gateway.ts";
import { rewrite } from "./query.ts";

import type { Gateway } from "./providers.ts";
import type { SearchInput } from "./query.ts";

export class InvalidImageError extends Error {
  override name = "InvalidImageError";
}

const decodeImage = async (image?: string) =>
  image === undefined
    ? undefined
    : await describeImage(Buffer.from(image.slice(image.indexOf(",") + 1), "base64")).catch(() => {
        throw new InvalidImageError("Use a valid PNG, JPEG or WebP under 16 megapixels.");
      });

const entrySchema = z.object({
  colors: z.array(z.string()).optional(),
  description: z.string(),
  name: z.string(),
  searchDescription: z.string().optional(),
  tags: z.array(z.string()),
});

const featuredSchema = buildMetaSchema.and(z.object({ slug: z.string() }));

type Row = Awaited<ReturnType<SearchStore["find"]>>[number];

const kindOf = ({ buildId, referenceId }: Row) => {
  if (referenceId !== null) {
    return "reference" as const;
  }

  return buildId === null ? ("featured" as const) : ("build" as const);
};

const parseRow = (row: Row) => {
  const record: unknown = JSON.parse(row.metadata);

  return { ...row, entry: entrySchema.parse(record), kind: kindOf(row), record };
};

const toResult = ({
  entry,
  id,
  kind,
  preview,
  record,
  score,
  total,
}: ReturnType<typeof parseRow>) => {
  const { colors = [], name, tags } = entry;
  const base = { colors, id, name, score, tags, total };

  if (kind !== "featured") {
    return { ...base, kind };
  }

  const build = featuredSchema.parse(record);

  return {
    ...base,
    build,
    kind,
    preview:
      preview === 1 && build.cover !== undefined ? assetUrl(coverStillKey(build.cover)) : undefined,
  };
};

/** One ranked result: a featured build whole, or the id of an account's build or reference. */
export type SearchResult = ReturnType<typeof toResult>;

type Providers = Pick<Gateway, "embed" | "judge" | "rerankImages"> & {
  analyze?: Gateway["analyze"];
};

const enrich = async (input: SearchInput, image: string | undefined, providers: Providers) => {
  const plan = rewrite(input);

  if (image === undefined && !plan.raw) {
    return { embedding: undefined, intent: "", plan };
  }

  const details = await providers.analyze?.(plan.raw, image).catch(() => null);

  if (details) {
    for (const tag of details.tags) {
      plan.inferred.add(tag);
    }

    if (!plan.palette.length) {
      plan.palette = details.colors.map((value) => ({ accent: false, color: fromHex(value) }));
    }
  }

  const text = details?.description ?? plan.semantic;
  const [embedding] = text ? await providers.embed([text], true).catch(() => []) : [];

  return {
    embedding,
    intent:
      image !== undefined && details
        ? [plan.raw, details.description].filter(Boolean).join(" ")
        : plan.raw,
    plan,
  };
};

/**
 * Agent search: a Luna rewrite of the query or screenshot, its embedding, weighted score
 * fusion, then a Luna rerank of the top 12. Every call can cost money.
 */
export const retrieveForAgent = async (
  store: SearchStore,
  input: SearchInput,
  providers: Providers,
  scope?: SearchScope,
) => {
  const image = await decodeImage(input.image);
  const { plan, embedding, intent } = await enrich(input, image?.jpeg, providers);

  const rerank =
    (intent !== "" || (image !== undefined && providers.rerankImages)) && input.offset < 12;

  const start = rerank ? 0 : input.offset;
  const limit = rerank ? Math.max(12, input.offset + input.limit) : input.limit;

  const rows = await store.find({
    ...plan,
    embedding,
    embeddingModel,
    grid: image?.visual.grid,
    installable: input.installable,
    limit,
    offset: start,
    scope,
    tags: input.tags,
  });

  const ranked = rows.map(parseRow);

  if (rerank && ranked.length > 1) {
    const top = ranked.slice(0, 12);

    const previews = providers.rerankImages
      ? await store.previews(top.map((row) => row.id))
      : undefined;

    const scores = await providers
      .judge(
        intent,
        top.map(({ entry, id, visualSimilarity, colorMatch }) => ({
          colorMatch,
          description: [entry.description, entry.searchDescription].filter(Boolean).join(" "),
          name: entry.name,
          preview: previews?.get(id),
          tags: entry.tags,
          visualSimilarity,
        })),
        image?.jpeg,
      )
      .catch(() => []);

    if (scores.length === top.length) {
      for (const [i, item] of top.entries()) {
        item.score += (scores[i] ?? 0) * 0.2;
      }

      ranked.splice(0, top.length, ...top.toSorted((a, b) => b.score - a.score));
    }
  }

  return ranked.slice(input.offset - start, input.offset - start + input.limit).map(toResult);
};

const QUERY_EMBEDDINGS = 1000;
const queryEmbeddings = new Map<string, number[]>();

const embedQuery = async (text: string, embed: Gateway["embed"]) => {
  const key = `${embeddingModel}:${text}`;
  const cached = queryEmbeddings.get(key);

  if (cached) {
    queryEmbeddings.delete(key);
    queryEmbeddings.set(key, cached);

    return cached;
  }

  const [embedding] = await embed([text], true).catch(() => []);

  if (embedding) {
    queryEmbeddings.set(key, embedding);

    for (const oldest of queryEmbeddings.keys()) {
      if (queryEmbeddings.size <= QUERY_EMBEDDINGS) {
        break;
      }

      queryEmbeddings.delete(oldest);
    }
  }

  return embedding;
};

/**
 * Embedding search: filters, keywords with synonyms and tags, the query's embedding, and a
 * screenshot's layout and colors, merged by reciprocal rank fusion. No language model runs.
 */
export const retrieveByEmbedding = async (
  store: SearchStore,
  input: SearchInput,
  embed: Gateway["embed"],
  scope?: SearchScope,
) => {
  const image = await decodeImage(input.image);
  const plan = rewrite(input);
  const embedding = plan.words ? await embedQuery(plan.words, embed) : undefined;

  const rows = await store.find({
    ...plan,
    embedding,
    embeddingModel,
    fusion: "rank",
    grid: image?.visual.grid,
    installable: input.installable,
    limit: input.limit,
    offset: input.offset,
    scope,
    tags: input.tags,
  });

  return rows.map((row) => toResult(parseRow(row)));
};

/**
 * The basic search: searches the index with embedding search, or answers `null` before its first
 * sync. `scope` says whose entries it may find beside the featured builds; without one, none.
 */
export const embeddingSearch = async (input: SearchInput, scope?: SearchScope) => {
  const store = catalogSearch();

  if (!(await store.ready().catch(() => false))) {
    return null;
  }

  return { results: await retrieveByEmbedding(store, input, gateway.embed, scope) };
};

const PAID_SEARCHES_PER_HOUR = 100;

const billable = (input: Pick<SearchInput, "image" | "query">) =>
  gateway.enabled() && (Boolean(input.query) || input.image !== undefined);

/**
 * The agentic search, in the same `scope` as `embeddingSearch`, or `null` before its first sync. A billable
 * search spends one of `payer`'s paid searches for the hour; once they are spent it falls back to
 * embedding search and `limited` says so.
 */
export const agentSearch = async (input: SearchInput, payer: string, scope?: SearchScope) => {
  const store = catalogSearch();

  if (!(await store.ready().catch(() => false))) {
    return null;
  }

  const billed = billable(input);

  const paid =
    billed &&
    (await spendHourlyAllowance({
      bucket: "search",
      client: payer,
      perHour: PAID_SEARCHES_PER_HOUR,
    }));

  return {
    limited: billed && !paid,
    results: paid
      ? await retrieveForAgent(store, input, gateway, scope)
      : await retrieveByEmbedding(store, input, gateway.embed, scope),
  };
};
