import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import { relations } from "./drizzle-relations.ts";

const BUSY_TIMEOUT_MS = 5000;

const createDb = () => {
  const url = process.env.TURSO_DATABASE_URL;

  if (url === undefined || url === "") {
    throw new Error("Missing TURSO_DATABASE_URL");
  }

  const authToken = process.env.TURSO_AUTH_TOKEN;

  const client = createClient({
    authToken: authToken === "" ? undefined : authToken,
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
