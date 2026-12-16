import { sql } from "drizzle-orm";

/** A `timestamp_ms` column's default: the database's clock, in milliseconds. */
export const nowMs = () => sql`(cast(unixepoch('subsecond') * 1000 as integer))`;
