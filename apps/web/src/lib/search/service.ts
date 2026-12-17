import { spendHourlyAllowance } from "@repo/service/hourly-allowance";
import { catalogSearch } from "@repo/service/search";
import { z } from "zod";
import { contentMetaSchema, coverStillKey } from "../content/content-schema.ts";
import { assetUrl } from "../assets.ts";

import { gateway } from "./gateway.ts";
import { embeddingModel } from "./providers.ts";
import { rewrite } from "./query.ts";
import { describeImage, fromHex } from "./visual.ts";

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

const componentSchema = contentMetaSchema.and(
  z.object({
    colors: z.array(z.string()).optional(),
    searchDescription: z.string().optional(),
    slug: z.string(),
  }),
);

type Row = Awaited<ReturnType<ReturnType<typeof catalogSearch>["find"]>>[number];

const parseRow = ({ metadata, ...features }: Row) => ({
  ...features,
  component: componentSchema.parse(JSON.parse(metadata)),
});

const toResult = ({ component, preview, total, score }: ReturnType<typeof parseRow>) => ({
  total,
  score,
  ...component,
  colors: component.colors ?? [],
  preview:
    preview === 1 && component.cover !== undefined
      ? assetUrl(coverStillKey(component.cover))
      : undefined,
});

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
 * The advanced path: a Luna rewrite of the query or screenshot, its embedding, weighted score
 * fusion, then a Luna rerank of the top 12. Every call can cost money.
 */
export const retrieve = async (
  store: ReturnType<typeof catalogSearch>,
  input: SearchInput,
  providers: Providers,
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
    tags: input.tags,
  });

  const ranked = rows.map(parseRow);

  if (rerank && ranked.length > 1) {
    const top = ranked.slice(0, 12);

    const previews = providers.rerankImages
      ? await store.previews(top.map((row) => row.component.slug))
      : undefined;

    const scores = await providers
      .judge(
        intent,
        top.map(({ component, visualSimilarity, colorMatch }) => ({
          colorMatch,
          description: [component.description, component.searchDescription]
            .filter(Boolean)
            .join(" "),
          name: component.name,
          preview: previews?.get(component.slug),
          tags: component.tags,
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
 * The free path: filters, keywords with synonyms and tags, the query's embedding, and a
 * screenshot's layout and colors, merged by reciprocal rank fusion. No language model runs.
 */
export const retrieveFree = async (
  store: ReturnType<typeof catalogSearch>,
  input: SearchInput,
  embed: Gateway["embed"],
) => {
  const image = await decodeImage(input.image);
  const plan = rewrite(input);
  const text = plan.semantic || [...plan.inferred].join(" ");
  const embedding = text ? await embedQuery(text, embed) : undefined;

  const rows = await store.find({
    ...plan,
    embedding,
    embeddingModel,
    fusion: "rank",
    grid: image?.visual.grid,
    installable: input.installable,
    limit: input.limit,
    offset: input.offset,
    tags: input.tags,
  });

  return rows.map((row) => toResult(parseRow(row)));
};

/** Searches the index on the free path, or answers `null` before its first sync. */
export const search = async (input: SearchInput) => {
  const store = catalogSearch();

  if (!(await store.ready().catch(() => false))) {
    return null;
  }

  return { results: await retrieveFree(store, input, gateway.embed) };
};

const PAID_SEARCHES_PER_HOUR = 100;

const billable = (input: Pick<SearchInput, "image" | "query">) =>
  gateway.enabled() && (Boolean(input.query) || input.image !== undefined);

/**
 * Searches the index on the advanced path, or answers `null` before its first sync. A billable
 * search spends one of `payer`'s paid searches for the hour; once they are spent it falls back to
 * the free path and `limited` says so.
 */
export const advancedSearch = async (input: SearchInput, payer: string) => {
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
      ? await retrieve(store, input, gateway)
      : await retrieveFree(store, input, gateway.embed),
  };
};
