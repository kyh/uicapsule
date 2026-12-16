import { and, eq, lt, lte, or } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

/** A row's place in save order: by `createdAt`, ties broken by `id`. */
export interface Saved {
  createdAt: Date;
  id: string;
}

/**
 * Rows saved up to and including `upTo`, or every row without it. A cap checked after the write,
 * against only the rows before it, admits racing writes in one order: none can slip under it.
 */
export const savedUpTo = (
  columns: { createdAt: AnySQLiteColumn; id: AnySQLiteColumn },
  upTo: Saved | undefined,
) =>
  upTo === undefined
    ? undefined
    : or(
        lt(columns.createdAt, upTo.createdAt),
        and(eq(columns.createdAt, upTo.createdAt), lte(columns.id, upTo.id)),
      );
