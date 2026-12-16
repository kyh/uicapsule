import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { nowMs } from "./now-ms.ts";

/**
 * A content component a user published: its slug on their account, the build it serves, and who
 * may see it. A private one opens only through its owner's keyed link; a public one is on their
 * profile.
 */
export const contentComponent = sqliteTable(
  "content_component",
  {
    build: text("build").notNull(),
    referenceId: text("reference_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(nowMs()).notNull(),
    description: text("description").notNull().default(""),
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    tags: text("tags", { mode: "json" }).$type<string[]>().default([]).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(nowMs())
      .$onUpdate(() => new Date())
      .notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    visibility: text("visibility", { enum: ["private", "public"] })
      .notNull()
      .default("private"),
  },
  (table) => [
    uniqueIndex("content_component_user_slug_idx").on(table.userId, table.slug),
    index("content_component_updated_idx").on(table.updatedAt),
  ],
);
