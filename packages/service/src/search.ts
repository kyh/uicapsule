import { getDb } from "@repo/db/drizzle-client";
import type { Db } from "@repo/db/drizzle-client";
import {
  searchColor,
  searchComponent,
  searchPreview,
  searchTag,
} from "@repo/db/drizzle-schema-search";
import { inArray, sql } from "drizzle-orm";
import { z } from "zod";

type Lab = [number, number, number];

export interface SearchDocument {
  additionalTags?: string[];
  component: {
    slug: string;
    name: string;
    description: string;
    addedAt: string;
    tags: string[];
    type: "local" | "remote";
    authors?: { name: string }[];
    inspiredBy?: { label: string }[];
  };
  digest: string;
  description?: string;
  colors?: string[];
  embedding?: number[];
  embeddingModel?: string;
  jpeg?: string;
  visual?: { grid: Lab[]; palette: { color: Lab; weight: number }[] };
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
}

const RRF_K = 60;

const tokenize = (text: string) => ` ${text.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, " ")}`;
const vector = (values?: number[]) => (values ? sql`vector32(${JSON.stringify(values)})` : null);

const componentRow = ({
  component: c,
  additionalTags = [],
  digest,
  visual,
  embedding,
  embeddingModel,
  description,
  colors,
}: SearchDocument) => ({
  addedAt: c.addedAt,
  digest,
  embedding: vector(embedding),
  grid: vector(visual?.grid.flat()),
  installable: c.type === "local",
  metadata: JSON.stringify({
    ...c,
    additionalTags,
    colors,
    embeddingModel,
    searchDescription: description,
    tags: [...c.tags, ...additionalTags],
  }),
  name: tokenize(`${c.name} ${c.slug}`),
  slug: c.slug,
  terms: tokenize(
    [
      c.description,
      description,
      ...(c.authors ?? []).map((a) => a.name),
      ...(c.inspiredBy ?? []).map((a) => a.label),
    ].join(" "),
  ),
});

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
    ))*(${weight})) from search_color where slug=c.slug),0)`;
  });

  return sql`(${sql.join(scores, sql` + `)}) / ${scores.length}`;
};

const rankedQuery = (q: Query) => {
  const filters = [sql`1`];

  if (q.installable !== undefined) {
    filters.push(sql`installable=${Number(q.installable)}`);
  }

  for (const tag of new Set(q.tags)) {
    filters.push(sql`slug in (select slug from search_tag where tag=${tag})`);
  }

  if (!q.raw && !q.grid && !q.palette.length) {
    return sql`select metadata,count(*) over() as total,0 as score,0 as visualSimilarity,0 as colorMatch,grid is not null as preview
      from search_component where ${sql.join(filters, sql` and `)}
      order by added_at desc,slug limit ${q.limit} offset ${q.offset}`;
  }

  const paletteWeight = q.keywords.length + q.inferred.size > 0 ? 0.3 : 1;

  const preferred = q.inferred.size
    ? sql`(select count(*) * 0.6 / ${q.inferred.size} from search_tag where search_tag.slug=c.slug and tag in ${[...q.inferred]})`
    : sql`0`;

  const semantic = q.embedding
    ? sql`case when embedding is not null and json_extract(metadata,'$.embeddingModel') is ${q.embeddingModel ?? null} then max(0,0.85-vector_distance_cos(embedding,${vector(q.embedding)})) else 0 end`
    : sql`0`;

  const visual = q.grid
    ? sql`case when grid is not null then exp(-5*vector_distance_l2(grid,${vector(q.grid.flat())})/8) else 0 end`
    : sql`0`;

  const exact = sql`case when slug=${q.raw} or lower(json_extract(metadata,'$.name'))=${q.raw} then 1 else 0 end`;
  const lexical = sql`${keywordScore(q)} + ${preferred}`;

  if (q.fusion === "rank") {
    const reciprocal = (signal: string, kept = `${signal}>0`) =>
      sql.raw(
        `case when ${kept} then 1.0/(${RRF_K}+rank() over (order by ${signal} desc)) else 0 end`,
      );

    return sql`
      with features as materialized (
        select slug,added_at,grid is not null as preview,${exact} as exact,${lexical} as lexical,
          ${semantic} as semantic,${visual} as visualSimilarity,${colorScore(q)} as colorMatch
        from search_component c where ${sql.join(filters, sql` and `)}
      ), fused as (
        select *,exact+${reciprocal("lexical")}+${reciprocal("semantic")}
          +${reciprocal("visualSimilarity")}+${paletteWeight}*${reciprocal("colorMatch", "colorMatch>=0.05")} as score
        from features where exact>0 or lexical>0 or semantic>0 or visualSimilarity>0 or colorMatch>=0.05
      ), page as (
        select *,count(*) over() as total from fused
        order by score desc,added_at desc,slug limit ${q.limit} offset ${q.offset}
      )
      select metadata,total,score,visualSimilarity,colorMatch,preview from page
      join search_component using(slug) order by score desc,page.added_at desc,page.slug`;
  }

  return sql`
    with features as materialized (
      select slug,added_at,grid is not null as preview,
        3*${exact} + ${lexical} + 1.6*(${semantic}) as relevance,
        ${visual} as visualSimilarity, ${colorScore(q)} as colorMatch
      from search_component c where ${sql.join(filters, sql` and `)}
    ), page as (
      select *,count(*) over() as total,relevance+visualSimilarity+${paletteWeight}*colorMatch as score from features
      where relevance>0 or visualSimilarity>0 or colorMatch>=0.05
      order by score desc,added_at desc,slug limit ${q.limit} offset ${q.offset}
    )
    select metadata,total,score,visualSimilarity,colorMatch,preview from page
    join search_component using(slug) order by score desc,page.added_at desc,page.slug`;
};

const match = z.object({
  colorMatch: z.number(),
  metadata: z.string(),
  preview: z.number(),
  score: z.number(),
  total: z.number(),
  visualSimilarity: z.number(),
});

export const searchStore = (connection: Db) => {
  const deletions = (slugs: string[]) =>
    [
      connection.delete(searchTag).where(inArray(searchTag.slug, slugs)),
      connection.delete(searchColor).where(inArray(searchColor.slug, slugs)),
      connection.delete(searchPreview).where(inArray(searchPreview.slug, slugs)),
      connection.delete(searchComponent).where(inArray(searchComponent.slug, slugs)),
    ] satisfies [object, object, object, object];

  return {
    async ready() {
      const rows = await connection
        .select({ slug: searchComponent.slug })
        .from(searchComponent)
        .limit(1);

      return rows.length > 0;
    },
    async additionalTags() {
      const rows = await connection.all(
        sql`select slug,json_extract(metadata,'$.additionalTags') as tags from search_component where json_array_length(metadata,'$.additionalTags')>0`,
      );

      const parsed = z.array(z.object({ slug: z.string(), tags: z.string() })).parse(rows);

      return Object.fromEntries(
        parsed.map(({ slug, tags }) => [slug, z.array(z.string()).parse(JSON.parse(tags))]),
      );
    },
    async digests() {
      const rows = await connection
        .select({ digest: searchComponent.digest, slug: searchComponent.slug })
        .from(searchComponent);

      return new Map(rows.map((row) => [row.slug, row.digest]));
    },
    async find(query: Query) {
      return match.array().parse(await connection.all(rankedQuery(query)));
    },
    async previews(slugs: string[]) {
      const rows = await connection
        .select()
        .from(searchPreview)
        .where(inArray(searchPreview.slug, slugs));

      return new Map(rows.map((row) => [row.slug, row.jpeg]));
    },
    async remove(slugs: string[]) {
      if (slugs.length) {
        await connection.batch(deletions(slugs));
      }
    },
    async write(documents: SearchDocument[]) {
      if (!documents.length) {
        return;
      }

      const slugs = documents.map((d) => d.component.slug);

      const tags = documents.flatMap(({ component, additionalTags = [] }) =>
        [...new Set([...component.tags, ...additionalTags])].map((tag) => ({
          slug: component.slug,
          tag,
        })),
      );

      const colors = documents.flatMap(
        ({ component, visual }) =>
          visual?.palette.map(({ color: [lightness, a, b], weight }, position) => ({
            a,
            b,
            lightness,
            position,
            slug: component.slug,
            weight,
          })) ?? [],
      );

      const previews = documents.flatMap(({ component, jpeg }) =>
        jpeg === undefined ? [] : [{ jpeg, slug: component.slug }],
      );

      await connection.batch([
        ...deletions(slugs),
        connection.insert(searchComponent).values(documents.map(componentRow)),
        connection.insert(searchTag).values(tags),
        ...(colors.length ? [connection.insert(searchColor).values(colors)] : []),
        ...(previews.length ? [connection.insert(searchPreview).values(previews)] : []),
      ]);
    },
  };
};

export const catalogSearch = () => searchStore(getDb());
