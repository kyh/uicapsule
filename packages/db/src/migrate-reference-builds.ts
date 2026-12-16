import { createClient } from "@libsql/client";
import type { Client } from "@libsql/client";

/**
 * Readies `reference_build` rows written before builds had their own id and owner, so the schema
 * push that makes those columns the primary key and NOT NULL keeps every build: it adds `id` and
 * `user_id` as nullable columns, gives each row a new id and its reference's owner, and renames the
 * old `built` status to `ready`. Session bindings, timestamps and quota history stay as they were.
 * Run it before the push; once the push has run it finds nothing to do.
 *
 * A one-off for #286. Run it once against production, then push, then delete it:
 * `pnpm exec dotenv -e .env.production.local -- node packages/db/src/migrate-reference-builds.ts`,
 * then `pnpm db:push-remote`. Delete it with its `knip.json` entry.
 */
export const migrateReferenceBuilds = async (client: Client) => {
  const columns = await client.execute("select name from pragma_table_info('reference_build')");

  if (columns.rows.length === 0) {
    return { added: [], backfilled: 0, renamed: 0 };
  }

  const added = ["id", "user_id"].filter(
    (name) => !columns.rows.some((column) => column.name === name),
  );

  await client.batch(
    added.map((name) => `alter table reference_build add column ${name} text`),
    "write",
  );

  const missing = await client.execute("select rowid from reference_build where id is null");

  await client.batch(
    missing.rows.map((row) => ({
      args: [crypto.randomUUID(), Number(row.rowid)],
      sql: "update reference_build set id = ? where rowid = ?",
    })),
    "write",
  );

  const owners = await client.execute(
    `update reference_build set user_id = (
       select reference.user_id from reference where reference.id = reference_build.reference_id
     ) where user_id is null`,
  );

  const renamed = await client.execute(
    "update reference_build set status = 'ready' where status = 'built'",
  );

  const orphans = await client.execute(
    "select count(*) as count from reference_build where user_id is null",
  );

  if (Number(orphans.rows[0]?.count ?? 0) > 0) {
    throw new Error(
      "Some builds have no reference to take an owner from: the push would refuse them. Inspect them before pushing.",
    );
  }

  return { added, backfilled: owners.rowsAffected, renamed: renamed.rowsAffected };
};

if (import.meta.main) {
  const url = process.env.TURSO_DATABASE_URL;

  if (url === undefined || url === "") {
    throw new Error("Missing TURSO_DATABASE_URL");
  }

  const authToken = process.env.TURSO_AUTH_TOKEN;
  const client = createClient({ authToken: authToken === "" ? undefined : authToken, url });

  console.log(JSON.stringify(await migrateReferenceBuilds(client)));
  client.close();
}
