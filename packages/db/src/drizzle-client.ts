import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import { relations } from "./drizzle-relations.ts";
import { databaseAuthToken, databaseUrl } from "./env.ts";

const BUSY_TIMEOUT_MS = 5000;

const createDb = () => {
  const url = databaseUrl();

  if (url === undefined) {
    throw new Error("Missing TURSO_DATABASE_URL");
  }

  const client = createClient({
    authToken: databaseAuthToken(),
    timeout: BUSY_TIMEOUT_MS,
    url,
  });

  return drizzle({ client, relations });
};

export type Db = ReturnType<typeof createDb>;

let instance: Db | undefined;

/**
 * The database, opened on first use. libSQL validates its URL when the client is created, so a
 * module-level client would make every import (a build, a test) need `TURSO_DATABASE_URL`.
 */
export const getDb = () => {
  instance ??= createDb();

  return instance;
};
