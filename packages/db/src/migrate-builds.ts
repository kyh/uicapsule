import { createClient } from "@libsql/client";

import { databaseAuthToken, databaseUrl } from "./env.ts";

const url = databaseUrl();

if (url === undefined) {
  throw new Error("Missing TURSO_DATABASE_URL");
}

const client = createClient({ authToken: databaseAuthToken(), url });

const NOW = "(cast(unixepoch('subsecond') * 1000 as integer))";

const TABLES = [
  `create table if not exists \`build\` (
	\`builder\` text NOT NULL,
	\`bundle\` text,
	\`created_at\` integer DEFAULT ${NOW} NOT NULL,
	\`description\` text DEFAULT '' NOT NULL,
	\`error\` text,
	\`id\` text PRIMARY KEY,
	\`name\` text DEFAULT '' NOT NULL,
	\`published_at\` integer,
	\`pull_request_url\` text,
	\`session_id\` text,
	\`slug\` text,
	\`status\` text NOT NULL,
	\`tags\` text DEFAULT '[]' NOT NULL,
	\`target\` text DEFAULT 'account' NOT NULL,
	\`updated_at\` integer DEFAULT ${NOW} NOT NULL,
	\`user_id\` text NOT NULL,
	\`visibility\` text DEFAULT 'private' NOT NULL,
	CONSTRAINT \`fk_build_user_id_user_id_fk\` FOREIGN KEY (\`user_id\`) REFERENCES \`user\`(\`id\`) ON DELETE CASCADE
)`,
  `create table if not exists \`build_reference\` (
	\`build_id\` text NOT NULL,
	\`reference_id\` text NOT NULL,
	CONSTRAINT \`build_reference_pk\` PRIMARY KEY(\`build_id\`, \`reference_id\`),
	CONSTRAINT \`fk_build_reference_build_id_build_id_fk\` FOREIGN KEY (\`build_id\`) REFERENCES \`build\`(\`id\`) ON DELETE CASCADE,
	CONSTRAINT \`fk_build_reference_reference_id_reference_id_fk\` FOREIGN KEY (\`reference_id\`) REFERENCES \`reference\`(\`id\`) ON DELETE CASCADE
)`,
  `create table if not exists \`search_entry\` (
	\`added_at\` text NOT NULL,
	\`build_id\` text UNIQUE,
	\`digest\` text NOT NULL,
	\`embedding\` blob,
	\`grid\` blob,
	\`id\` text PRIMARY KEY,
	\`installable\` integer NOT NULL,
	\`metadata\` text NOT NULL,
	\`name\` text NOT NULL,
	\`reference_id\` text UNIQUE,
	\`terms\` text NOT NULL,
	CONSTRAINT \`fk_search_entry_build_id_build_id_fk\` FOREIGN KEY (\`build_id\`) REFERENCES \`build\`(\`id\`) ON DELETE CASCADE,
	CONSTRAINT \`fk_search_entry_reference_id_reference_id_fk\` FOREIGN KEY (\`reference_id\`) REFERENCES \`reference\`(\`id\`) ON DELETE CASCADE
)`,
  `create table if not exists \`search_entry_color\` (
	\`a\` real NOT NULL,
	\`b\` real NOT NULL,
	\`entry_id\` text NOT NULL,
	\`lightness\` real NOT NULL,
	\`position\` integer NOT NULL,
	\`weight\` real NOT NULL,
	CONSTRAINT \`search_entry_color_pk\` PRIMARY KEY(\`entry_id\`, \`position\`),
	CONSTRAINT \`fk_search_entry_color_entry_id_search_entry_id_fk\` FOREIGN KEY (\`entry_id\`) REFERENCES \`search_entry\`(\`id\`) ON DELETE CASCADE
)`,
  `create table if not exists \`search_entry_preview\` (
	\`entry_id\` text PRIMARY KEY,
	\`jpeg\` text NOT NULL,
	CONSTRAINT \`fk_search_entry_preview_entry_id_search_entry_id_fk\` FOREIGN KEY (\`entry_id\`) REFERENCES \`search_entry\`(\`id\`) ON DELETE CASCADE
)`,
  `create table if not exists \`search_entry_tag\` (
	\`entry_id\` text NOT NULL,
	\`tag\` text NOT NULL,
	CONSTRAINT \`search_entry_tag_pk\` PRIMARY KEY(\`entry_id\`, \`tag\`),
	CONSTRAINT \`fk_search_entry_tag_entry_id_search_entry_id_fk\` FOREIGN KEY (\`entry_id\`) REFERENCES \`search_entry\`(\`id\`) ON DELETE CASCADE
)`,
  "create unique index if not exists `build_user_slug_idx` ON `build` (`user_id`,`slug`)",
  "create unique index if not exists `build_session_idx` ON `build` (`session_id`)",
  "create index if not exists `build_user_created_idx` ON `build` (`user_id`,`created_at`)",
  "create index if not exists `build_updated_idx` ON `build` (`updated_at`)",
  "create index if not exists `build_reference_reference_idx` ON `build_reference` (`reference_id`)",
  "create index if not exists `search_entry_newest` ON `search_entry` (`added_at`,`id`)",
  "create index if not exists `search_entry_by_tag` ON `search_entry_tag` (`tag`,`entry_id`)",
];

const REFERENCE_COLUMNS = {
  visibility: "text DEFAULT 'private' NOT NULL",
  visual_description: "text",
};

const PUBLISHED_BY_AGENT = `select component_id, created_at, id, session_id,
  row_number() over (partition by component_id order by created_at desc, id) as nth
  from reference_build where component_id is not null and builder = 'agent' and status = 'ready'`;

const COPIES = [
  `insert or ignore into build
    (builder, bundle, created_at, description, id, name, published_at, session_id, slug, status, tags, updated_at, user_id, visibility)
    select case when made.id is null then 'owner' else 'agent' end, c.build, coalesce(made.created_at, c.created_at),
      c.description, c.id, c.name, c.created_at, made.session_id, c.slug, 'ready', c.tags, c.updated_at, c.user_id, c.visibility
    from content_component c left join (${PUBLISHED_BY_AGENT}) made on made.component_id = c.id and made.nth = 1`,
  `insert or ignore into build
    (builder, created_at, error, id, pull_request_url, session_id, status, target, updated_at, user_id)
    select builder, created_at, error, id, pull_request_url, session_id, status, target, updated_at, user_id
    from reference_build where builder = 'agent'
      and id not in (select id from (${PUBLISHED_BY_AGENT}) where nth = 1)`,
  `insert or ignore into build_reference (build_id, reference_id)
    select component_id, reference_id from reference_build
    where component_id is not null and reference_id is not null`,
  `insert or ignore into build_reference (build_id, reference_id)
    select c.id, r.id from content_component c join reference r on r.id = c.reference_id`,
  `insert or ignore into build_reference (build_id, reference_id)
    select b.id, b.reference_id from reference_build b join build on build.id = b.id
    where b.reference_id is not null`,
];

const rowsOf = async (sql: string) => {
  const { rows } = await client.execute(sql);

  return rows;
};

const countOf = async (sql: string) => {
  const [row] = await rowsOf(`select count(*) as count from ${sql}`);

  return Number(row?.count);
};

const tables = await rowsOf(
  "select name from sqlite_master where name in ('content_component', 'reference_build')",
);

if (tables.length < 2) {
  throw new Error("The old tables are gone, so there is nothing left to copy.");
}

const columns = await rowsOf("select name from pragma_table_info('reference')");
const has = new Set(columns.map((column) => column.name));

const additions = Object.entries(REFERENCE_COLUMNS)
  .filter(([name]) => !has.has(name))
  .map(([name, type]) => `alter table reference add column ${name} ${type}`);

await client.batch([...TABLES, ...additions, ...COPIES], "write");

const report = {
  agentBuildsBefore: await countOf("reference_build where builder = 'agent'"),
  agentBuildsNow: await countOf("build where builder = 'agent'"),
  componentsBefore: await countOf("content_component"),
  componentsMissing: await countOf(
    "content_component where id not in (select id from build where slug is not null)",
  ),
  componentsNow: await countOf("build where slug is not null"),
  links: await countOf("build_reference"),
};

console.log(report);

if (report.componentsMissing > 0 || report.agentBuildsNow < report.agentBuildsBefore) {
  throw new Error("Some rows were not copied. Do not push the schema yet.");
}

client.close();
