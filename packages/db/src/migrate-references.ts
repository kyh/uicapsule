import { createClient } from "@libsql/client";

import { databaseAuthToken, databaseUrl } from "./env.ts";

const step = process.argv.at(2);

if (step !== "prepare" && step !== "copy") {
  throw new Error("Say which step to run: prepare, or copy");
}

const url = databaseUrl();

if (url === undefined) {
  throw new Error("Missing TURSO_DATABASE_URL");
}

const client = createClient({ authToken: databaseAuthToken(), url });

const NOW = "(cast(unixepoch('subsecond') * 1000 as integer))";

const REFERENCE_COLUMNS = {
  bundle: "text",
  kind: "text DEFAULT 'capture' NOT NULL",
  slug: "text",
  updated_at: "integer",
  visibility: "text DEFAULT 'private' NOT NULL",
  visual_description: "text",
  visual_tags: "text DEFAULT '[]' NOT NULL",
};

const TABLES = [
  `create table if not exists \`agent_run\` (
	\`capture_id\` text,
	\`component_id\` text,
	\`created_at\` integer DEFAULT ${NOW} NOT NULL,
	\`error\` text,
	\`id\` text PRIMARY KEY,
	\`pull_request_url\` text,
	\`session_id\` text,
	\`status\` text NOT NULL,
	\`target\` text DEFAULT 'account' NOT NULL,
	\`updated_at\` integer DEFAULT ${NOW} NOT NULL,
	\`user_id\` text NOT NULL,
	CONSTRAINT \`fk_agent_run_capture_id_reference_id_fk\` FOREIGN KEY (\`capture_id\`) REFERENCES \`reference\`(\`id\`) ON DELETE SET NULL,
	CONSTRAINT \`fk_agent_run_component_id_reference_id_fk\` FOREIGN KEY (\`component_id\`) REFERENCES \`reference\`(\`id\`) ON DELETE SET NULL,
	CONSTRAINT \`fk_agent_run_user_id_user_id_fk\` FOREIGN KEY (\`user_id\`) REFERENCES \`user\`(\`id\`) ON DELETE CASCADE
)`,
  `create table if not exists \`component_capture\` (
	\`capture_id\` text NOT NULL,
	\`component_id\` text NOT NULL,
	CONSTRAINT \`component_capture_pk\` PRIMARY KEY(\`component_id\`, \`capture_id\`),
	CONSTRAINT \`fk_component_capture_capture_id_reference_id_fk\` FOREIGN KEY (\`capture_id\`) REFERENCES \`reference\`(\`id\`) ON DELETE CASCADE,
	CONSTRAINT \`fk_component_capture_component_id_reference_id_fk\` FOREIGN KEY (\`component_id\`) REFERENCES \`reference\`(\`id\`) ON DELETE CASCADE
)`,
  `create table if not exists \`search_entry\` (
	\`added_at\` text NOT NULL,
	\`digest\` text NOT NULL,
	\`embedding\` blob,
	\`grid\` blob,
	\`id\` text PRIMARY KEY,
	\`installable\` integer NOT NULL,
	\`metadata\` text NOT NULL,
	\`name\` text NOT NULL,
	\`reference_id\` text UNIQUE,
	\`terms\` text NOT NULL,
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
  "create index if not exists `agent_run_capture_idx` ON `agent_run` (`capture_id`)",
  "create unique index if not exists `agent_run_session_idx` ON `agent_run` (`session_id`)",
  "create index if not exists `agent_run_user_created_idx` ON `agent_run` (`user_id`,`created_at`)",
  "create index if not exists `component_capture_capture_idx` ON `component_capture` (`capture_id`)",
  "create unique index if not exists `reference_user_slug_idx` ON `reference` (`user_id`,`slug`)",
  "create index if not exists `search_entry_newest` ON `search_entry` (`added_at`,`id`)",
  "create index if not exists `search_entry_by_tag` ON `search_entry_tag` (`tag`,`entry_id`)",
];

const COPIES = [
  `insert or ignore into reference
    (bundle, created_at, description, files, id, kind, links, name, slug, tags, updated_at, user_id, visibility)
    select build, created_at, description, '[]', id, 'component', '[]', name, slug, tags, updated_at, user_id, visibility
    from content_component`,
  `insert or ignore into agent_run
    (capture_id, component_id, created_at, error, id, pull_request_url, session_id, status, target, updated_at, user_id)
    select reference_id, component_id, created_at, error, id, pull_request_url, session_id, status, target, updated_at, user_id
    from reference_build where builder = 'agent'`,
  `insert or ignore into component_capture (component_id, capture_id)
    select component_id, reference_id from reference_build
    where component_id is not null and reference_id is not null`,
  `insert or ignore into component_capture (component_id, capture_id)
    select c.id, r.id from content_component c join reference r on r.id = c.reference_id`,
];

const rowsOf = async (sql: string) => {
  const { rows } = await client.execute(sql);

  return rows;
};

const countOf = async (sql: string) => {
  const [row] = await rowsOf(`select count(*) as count from ${sql}`);

  return Number(row?.count);
};

const old = await countOf(
  "sqlite_master where type = 'table' and name in ('content_component', 'reference_build')",
);

if (old < 2) {
  throw new Error("The old tables are gone, so there is nothing left to copy.");
}

if (step === "prepare") {
  const columns = await rowsOf("select name from pragma_table_info('reference')");
  const has = new Set(columns.map((column) => column.name));

  const additions = Object.entries(REFERENCE_COLUMNS)
    .filter(([name]) => !has.has(name))
    .map(([name, type]) => `alter table reference add column ${name} ${type}`);

  await client.batch([...additions, ...TABLES], "write");
  console.log(
    `Added ${additions.length} columns, and the new tables. Deploy the app, then run copy.`,
  );
} else {
  await client.batch(COPIES, "write");

  const report = {
    components: await countOf("content_component"),
    componentsMissing: await countOf(
      "content_component where id not in (select id from reference where kind = 'component')",
    ),
    links: await countOf("component_capture"),
    runs: await countOf("reference_build where builder = 'agent'"),
    runsMissing: await countOf(
      "reference_build where builder = 'agent' and id not in (select id from agent_run)",
    ),
  };

  console.log(report);

  if (report.componentsMissing > 0 || report.runsMissing > 0) {
    throw new Error("Some rows were not copied. Do not push the schema yet.");
  }
}

client.close();
