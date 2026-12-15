import type { Db } from "@repo/db/drizzle-client";

/** Where a store call runs: the database, or a transaction a caller opened on it. */
export type DbExecutor = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];
