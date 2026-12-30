import { after, beforeEach } from "node:test";
import { createClient } from "@libsql/client";
import { getDb } from "@repo/db/drizzle-client";
import * as schemaAuth from "@repo/db/drizzle-schema-auth";
import * as schemaReference from "@repo/db/drizzle-schema-reference";
import * as schemaSearch from "@repo/db/drizzle-schema-search";
import * as schemaSkill from "@repo/db/drizzle-schema-skill";
import { drizzle } from "drizzle-orm/libsql";
import { reset } from "drizzle-seed";

import * as testEnv from "./env.ts";

const testDatabaseUrl = testEnv.testDatabaseUrl();

if (testDatabaseUrl === undefined) {
  throw new Error("TEST_TURSO_DATABASE_URL is unset: run the suite through `pnpm test`.");
}

if (!testDatabaseUrl.startsWith("file:")) {
  throw new Error(`TEST_TURSO_DATABASE_URL must be a local file: URL, got ${testDatabaseUrl}.`);
}

// WARNING: fixtures and better-auth write through the app's connection, so under test it must be the test database.
if (testEnv.appDatabaseUrl() !== testDatabaseUrl) {
  throw new Error(
    "TURSO_DATABASE_URL must equal TEST_TURSO_DATABASE_URL under test: run `pnpm test`.",
  );
}

/**
 * Call once in a database suite: every test starts from empty tables (all of them), and the suite closes its
 * connections. The reset runs on a connection opened from TEST_TURSO_DATABASE_URL itself, so it
 * can empty no other database.
 */
export const resetDatabaseBeforeEach = () => {
  const client = createClient({ url: testDatabaseUrl });
  const testDb = drizzle({ client });

  beforeEach(async () => {
    await reset(testDb, {
      ...schemaAuth,
      ...schemaReference,
      ...schemaSearch,
      ...schemaSkill,
    });
  });

  after(() => {
    client.close();
    getDb().$client.close();
  });
};
