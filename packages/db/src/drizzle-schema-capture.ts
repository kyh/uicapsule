import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { contentComponent } from "./drizzle-schema-component.ts";

/**
 * Something seen on a page and saved to be built: a screenshot, what the visitor wrote, and where
 * it came from. A signed-in user's capture sits in their own build queue; an anonymous one, with
 * no `userId`, in the public queue. Its files live in Blob under `captures/<owner>/<id>/`.
 */
export const capture = sqliteTable(
  "capture",
  {
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    creditName: text("credit_name"),
    creditUrl: text("credit_url"),
    description: text("description").notNull(),
    files: text("files", { mode: "json" }).$type<string[]>().notNull(),
    html: text("html"),
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    pageUrl: text("page_url"),
    references: text("references", { mode: "json" }).$type<string[]>().notNull(),
    selector: text("selector"),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("capture_user_created_idx").on(table.userId, table.createdAt)],
);

/**
 * Where a capture is in its build. A capture with no row has not been queued: a user's capture
 * until they build it, never a public one, which is queued when it is saved. `builder` is who
 * builds it: the UICapsule agent (into a pull request for a public capture, into the owner's
 * account for theirs) or the owner's own agent.
 */
export const captureBuild = sqliteTable(
  "capture_build",
  {
    builder: text("builder", { enum: ["agent", "owner"] }).notNull(),
    captureId: text("capture_id")
      .primaryKey()
      .references(() => capture.id, { onDelete: "cascade" }),
    componentId: text("component_id").references(() => contentComponent.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    error: text("error"),
    pullRequestUrl: text("pull_request_url"),
    sessionId: text("session_id"),
    status: text("status", {
      enum: ["queued", "building", "built", "failed", "declined"],
    }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("capture_build_status_idx").on(table.status, table.createdAt),
    index("capture_build_session_idx").on(table.sessionId),
  ],
);

/** Anonymous writes per client per window, so the public queue can't be flooded. */
export const anonymousWrite = sqliteTable("anonymous_write", {
  count: integer("count").notNull(),
  key: text("key").primaryKey(),
  windowStart: integer("window_start", { mode: "timestamp_ms" }).notNull(),
});
