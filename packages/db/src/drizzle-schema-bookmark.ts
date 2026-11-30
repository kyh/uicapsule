import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth";

/**
 * A capture a user saved to their account from the browser extension, for their own agent to
 * build. Its files live in Blob under `bookmarks/<user id>/<id>/`.
 */
export const bookmark = sqliteTable(
  "bookmark",
  {
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    description: text("description").notNull(),
    files: text("files", { mode: "json" }).$type<string[]>().notNull(),
    html: text("html"),
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    pageUrl: text("page_url").notNull(),
    references: text("references", { mode: "json" }).$type<string[]>().notNull(),
    selector: text("selector"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("bookmark_user_created_idx").on(table.userId, table.createdAt)],
);
