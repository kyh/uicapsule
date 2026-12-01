import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";

/**
 * A content component a user published: its slug on their account, the build it serves, and who
 * may see it. A private one opens only through its owner's keyed link; a public one is on their
 * profile. Being shown in the gallery is a separate decision, the submission's.
 */
export const contentComponent = sqliteTable(
  "content_component",
  {
    build: text("build").notNull(),
    captureId: text("capture_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    description: text("description").notNull().default(""),
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    tags: text("tags", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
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

/**
 * A public component's request to be featured in the gallery, and the admin's answer. The author
 * owns visibility; only an admin moves a submission out of `on_review`.
 */
export const componentSubmission = sqliteTable(
  "component_submission",
  {
    componentId: text("component_id")
      .primaryKey()
      .references(() => contentComponent.id, { onDelete: "cascade" }),
    cover: text("cover"),
    feedback: text("feedback"),
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
    status: text("status", { enum: ["on_review", "featured", "rejected"] }).notNull(),
    submittedAt: integer("submitted_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [index("component_submission_status_idx").on(table.status, table.submittedAt)],
);
