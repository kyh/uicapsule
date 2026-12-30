import { getDb } from "@repo/db/drizzle-client";
import type { Db } from "@repo/db/drizzle-client";
import { build } from "@repo/db/drizzle-schema-build";
import { reference } from "@repo/db/drizzle-schema-reference";
import {
  searchEntry,
  searchEntryColor,
  searchEntryPreview,
  searchEntryTag,
} from "@repo/db/drizzle-schema-search";
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import type { Lab } from "./visual.ts";

/** What search reads about one entry, the same for a featured build, a published one and a reference. */
export interface SearchItem {
  addedAt: string;
  description: string;
  /** A featured build's slug, a published build's id or a reference's id. */
  id: string;
  installable: boolean;
  name: string;
  /** Kept with the entry and answered with it, for one whose source isn't in the database. */
  record?: object;
  /** The last part of its address, when it has one of its own. */
  slug?: string;
  tags: string[];
  /** Other words it can be found by, such as who made it. */
  words: string[];
}

export interface SearchDocument {
  additionalTags?: string[];
  colors?: string[];
  description?: string;
  digest: string;
  embedding?: number[];
  embeddingModel?: string;
  item: SearchItem;
  jpeg?: string;
  /** The row an account's entry is drawn from; a featured build has none. */
  source?: { buildId: string } | { referenceId: string };
  visual?: { grid: Lab[]; palette: { color: Lab; weight: number }[] };
}

/** Which entries one search may find: the featured builds, what is public, and the viewer's own. */
export interface SearchScope {
  kind?: "component" | "reference";
  mineOnly?: boolean;
  viewerId: string | null;
}

interface Query {
  raw: string;
  keywords: { term: string; synonyms: string[] }[];
  inferred: Set<string>;
  tags?: string[];
  installable?: boolean;
  embedding?: number[];
  embeddingModel?: string;
  grid?: Lab[];
  palette: { color: Lab; accent: boolean }[];
  limit: number;
  offset: number;
  fusion?: "score" | "rank";
  scope?: SearchScope;
}

const RRF_K = 60;

const tokenize = (text: string) => ` ${text.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, " ")}`;
const vector = (values?: number[]) => (values ? sql`vector32(${JSON.stringify(values)})` : null);

const sourceOf = ({ source }: SearchDocument) => ({
  buildId: source && "buildId" in source ? source.buildId : null,
  referenceId: source && "referenceId" in source ? source.referenceId : null,
});

const textOf = ({
  additionalTags = [],
  colors,
  description,
  digest,
  embedding,
  embeddingModel,
  item,
}: SearchDocument) => ({
  addedAt: item.addedAt,
  digest,
  embedding: vector(embedding),
  installable: item.installable,
  metadata: JSON.stringify({
    ...item.record,
    additionalTags,
    colors,
    description: item.description,
    embeddingModel,
    name: item.name,
    searchDescription: description,
    tags: [...new Set([...item.tags, ...additionalTags])],
  }),
  name: tokenize(`${item.name} ${item.slug ?? ""}`),
  terms: tokenize([item.description, description, ...item.words].join(" ")),
});

const tagsOf = ({ additionalTags = [], item }: SearchDocument) =>
  [...new Set([...item.tags, ...additionalTags])].map((tag) => ({ entryId: item.id, tag }));

const keywordScore = ({ keywords }: Query) => {
  if (!keywords.length) {
    return sql`0`;
  }

  const scores = keywords.map(({ term, synonyms }) => {
    const alternatives = synonyms.map((word) => sql`instr(name || ' ' || terms, ${` ${word}`})`);

    return sql`case when instr(name,${` ${term}`}) then 1.0
      when instr(terms,${` ${term}`}) then 0.5
      when ${alternatives.length ? sql.join(alternatives, sql` or `) : sql`0`} then 0.35 else 0 end`;
  });

  return sql`(${sql.join(scores, sql` + `)}) / ${scores.length}`;
};

const colorScore = ({ palette }: Query) => {
  if (!palette.length) {
    return sql`0`;
  }

  const scores = palette.map(({ color: [l, a, b], accent }) => {
    const weight = accent
      ? sql`case when weight<0.4 then 1 else 0.5 end`
      : sql`0.65+0.35*sqrt(weight)`;

    return sql`coalesce((select max(exp(-10*sqrt(
      (lightness-${l})*(lightness-${l})+(a-${a})*(a-${a})+(b-${b})*(b-${b})
    ))*(${weight})) from search_entry_color where entry_id=c.id),0)`;
  });

  return sql`(${sql.join(scores, sql` + `)}) / ${scores.length}`;
};

const featured = sql`(c.build_id is null and c.reference_id is null)`;

const inScope = (scope?: SearchScope) => {
  if (scope === undefined) {
    return featured;
  }

  const { kind, mineOnly = false, viewerId } = scope;
  const own = sql`user_id is ${viewerId}`;
  const visible = mineOnly ? own : sql`(visibility='public' or ${own})`;

  const kinds = [
    kind === "reference" || mineOnly ? undefined : featured,
    kind === "reference"
      ? undefined
      : sql`c.build_id in (select id from ${build} where slug is not null and ${visible})`,
    kind === "component"
      ? undefined
      : sql`c.reference_id in (select id from ${reference} where ${visible})`,
  ].filter((found) => found !== undefined);

  return sql`(${sql.join(kinds, sql` or `)})`;
};

const rankedQuery = (q: Query) => {
  const filters = [inScope(q.scope)];

  if (q.installable !== undefined) {
    filters.push(
      sql`c.build_id is null and c.reference_id is null and installable=${Number(q.installable)}`,
    );
  }

  for (const tag of new Set(q.tags)) {
    filters.push(sql`c.id in (select entry_id from search_entry_tag where tag=${tag})`);
  }

  if (!q.raw && !q.grid && !q.palette.length) {
    return sql`select id,build_id as buildId,reference_id as referenceId,metadata,count(*) over() as total,0 as score,0 as visualSimilarity,0 as colorMatch,grid is not null as preview
      from search_entry c where ${sql.join(filters, sql` and `)}
      order by added_at desc,id limit ${q.limit} offset ${q.offset}`;
  }

  const paletteWeight = q.keywords.length + q.inferred.size > 0 ? 0.3 : 1;

  const preferred = q.inferred.size
    ? sql`(select count(*) * 0.6 / ${q.inferred.size} from search_entry_tag where entry_id=c.id and tag in ${[...q.inferred]})`
    : sql`0`;

  const semantic = q.embedding
    ? sql`case when embedding is not null and json_extract(metadata,'$.embeddingModel') is ${q.embeddingModel ?? null} then max(0,0.85-vector_distance_cos(embedding,${vector(q.embedding)})) else 0 end`
    : sql`0`;

  const visual = q.grid
    ? sql`case when grid is not null then exp(-5*vector_distance_l2(grid,${vector(q.grid.flat())})/8) else 0 end`
    : sql`0`;

  const exact = sql`case when id=${q.raw} or lower(json_extract(metadata,'$.name'))=${q.raw} then 1 else 0 end`;
  const lexical = sql`${keywordScore(q)} + ${preferred}`;

  if (q.fusion === "rank") {
    const reciprocal = (signal: string, kept = `${signal}>0`) =>
      sql.raw(
        `case when ${kept} then 1.0/(${RRF_K}+rank() over (order by ${signal} desc)) else 0 end`,
      );

    return sql`
      with features as materialized (
        select id,added_at,grid is not null as preview,${exact} as exact,${lexical} as lexical,
          ${semantic} as semantic,${visual} as visualSimilarity,${colorScore(q)} as colorMatch
        from search_entry c where ${sql.join(filters, sql` and `)}
      ), fused as (
        select *,exact+${reciprocal("lexical")}+${reciprocal("semantic")}
          +${reciprocal("visualSimilarity")}+${paletteWeight}*${reciprocal("colorMatch", "colorMatch>=0.05")} as score
        from features where exact>0 or lexical>0 or semantic>0 or visualSimilarity>0 or colorMatch>=0.05
      ), page as (
        select *,count(*) over() as total from fused
        order by score desc,added_at desc,id limit ${q.limit} offset ${q.offset}
      )
      select id,build_id as buildId,reference_id as referenceId,metadata,total,score,visualSimilarity,colorMatch,preview from page
      join search_entry using(id) order by score desc,page.added_at desc,id`;
  }

  return sql`
    with features as materialized (
      select id,added_at,grid is not null as preview,
        3*${exact} + ${lexical} + 1.6*(${semantic}) as relevance,
        ${visual} as visualSimilarity, ${colorScore(q)} as colorMatch
      from search_entry c where ${sql.join(filters, sql` and `)}
    ), page as (
      select *,count(*) over() as total,relevance+visualSimilarity+${paletteWeight}*colorMatch as score from features
      where relevance>0 or visualSimilarity>0 or colorMatch>=0.05
      order by score desc,added_at desc,id limit ${q.limit} offset ${q.offset}
    )
    select id,build_id as buildId,reference_id as referenceId,metadata,total,score,visualSimilarity,colorMatch,preview from page
    join search_entry using(id) order by score desc,page.added_at desc,id`;
};

const match = z.object({
  buildId: z.string().nullable(),
  colorMatch: z.number(),
  id: z.string(),
  metadata: z.string(),
  preview: z.number(),
  referenceId: z.string().nullable(),
  score: z.number(),
  total: z.number(),
  visualSimilarity: z.number(),
});

/** Reads and writes the search index in one database. */
export const searchStore = (connection: Db) => {
  const isFeatured = and(isNull(searchEntry.buildId), isNull(searchEntry.referenceId));

  const deletions = (ids: string[]) =>
    [
      connection.delete(searchEntryTag).where(inArray(searchEntryTag.entryId, ids)),
      connection.delete(searchEntryColor).where(inArray(searchEntryColor.entryId, ids)),
      connection.delete(searchEntryPreview).where(inArray(searchEntryPreview.entryId, ids)),
      connection.delete(searchEntry).where(inArray(searchEntry.id, ids)),
    ] satisfies [object, object, object, object];

  return {
    async ready() {
      const rows = await connection
        .select({ id: searchEntry.id })
        .from(searchEntry)
        .where(isFeatured)
        .limit(1);

      return rows.length > 0;
    },
    async additionalTags() {
      const rows = await connection.all(
        sql`select id,json_extract(metadata,'$.additionalTags') as tags from search_entry where build_id is null and reference_id is null and json_array_length(metadata,'$.additionalTags')>0`,
      );

      const parsed = z.array(z.object({ id: z.string(), tags: z.string() })).parse(rows);

      return Object.fromEntries(
        parsed.map(({ id, tags }) => [id, z.array(z.string()).parse(JSON.parse(tags))]),
      );
    },
    async digests(from: "accounts" | "featured" = "featured") {
      const rows = await connection
        .select({ digest: searchEntry.digest, id: searchEntry.id })
        .from(searchEntry)
        .where(from === "featured" ? isFeatured : sql`not ${isFeatured}`);

      return new Map(rows.map((row) => [row.id, row.digest]));
    },
    async find(query: Query) {
      return match.array().parse(await connection.all(rankedQuery(query)));
    },
    async previews(ids: string[]) {
      const rows = await connection
        .select()
        .from(searchEntryPreview)
        .where(inArray(searchEntryPreview.entryId, ids));

      return new Map(rows.map((row) => [row.entryId, row.jpeg]));
    },
    async remove(ids: string[]) {
      if (ids.length) {
        await connection.batch(deletions(ids));
      }
    },
    async rewrite(document: SearchDocument) {
      const { id } = document.item;

      const [kept] = await connection
        .update(searchEntry)
        .set(textOf(document))
        .where(and(eq(searchEntry.id, id), isNotNull(searchEntry.grid)))
        .returning({ id: searchEntry.id });

      if (!kept) {
        return false;
      }

      const tags = tagsOf(document);
      const clear = connection.delete(searchEntryTag).where(eq(searchEntryTag.entryId, id));

      await (tags.length
        ? connection.batch([clear, connection.insert(searchEntryTag).values(tags)])
        : clear);

      return true;
    },
    async write(documents: SearchDocument[]) {
      if (!documents.length) {
        return;
      }

      const tags = documents.flatMap(tagsOf);

      const colors = documents.flatMap(
        ({ item, visual }) =>
          visual?.palette.map(({ color: [lightness, a, b], weight }, position) => ({
            a,
            b,
            entryId: item.id,
            lightness,
            position,
            weight,
          })) ?? [],
      );

      const previews = documents.flatMap(({ item, jpeg }) =>
        jpeg === undefined ? [] : [{ entryId: item.id, jpeg }],
      );

      await connection.batch([
        ...deletions(documents.map(({ item }) => item.id)),
        connection.insert(searchEntry).values(
          documents.map((document) => ({
            ...textOf(document),
            ...sourceOf(document),
            grid: vector(document.visual?.grid.flat()),
            id: document.item.id,
          })),
        ),
        ...(tags.length ? [connection.insert(searchEntryTag).values(tags)] : []),
        ...(colors.length ? [connection.insert(searchEntryColor).values(colors)] : []),
        ...(previews.length ? [connection.insert(searchEntryPreview).values(previews)] : []),
      ]);
    },
  };
};

export type SearchStore = ReturnType<typeof searchStore>;

/** The index of everything search can find: the featured builds, published builds and references. */
export const catalogSearch = () => searchStore(getDb());
