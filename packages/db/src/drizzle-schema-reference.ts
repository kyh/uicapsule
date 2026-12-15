import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { contentComponent } from "./drizzle-schema-component.ts";

/**
 * Something seen on a page and saved to be built: a screenshot, what the user wrote, its tags, who
 * made the original (`author`), and where it came from, with the picked element's computed `spec` and
 * what the page said about itself (`post`). `status` is where it is after its save: `saved`, `enriching`
 * while a background step fetches its media and fills its blank fields, then `ready` or `failed`. Every signed-in account's reference, the admin's included, is
 * kept here; only a visitor's is filed as a GitHub issue instead. Its files live in Blob under
 * `references/<userId>/<id>/`.
 */
export const reference = sqliteTable(
  "reference",
  {
    author: text("author", { mode: "json" }).$type<{ name: string; url: string }>(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    description: text("description").notNull(),
    edited: text("edited", { mode: "json" }).$type<string[]>().default([]).notNull(),
    files: text("files", { mode: "json" }).$type<string[]>().notNull(),
    html: text("html"),
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    pageUrl: text("page_url"),
    post: text("post", { mode: "json" }).$type<object>(),
    links: text("links", { mode: "json" }).$type<string[]>().notNull(),
    selector: text("selector"),
    spec: text("spec", { mode: "json" }).$type<object>(),
    status: text("status", { enum: ["saved", "enriching", "ready", "failed"] })
      .default("ready")
      .notNull(),
    tags: text("tags", { mode: "json" }).$type<string[]>().default([]).notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("reference_user_created_idx").on(table.userId, table.createdAt)],
);

/**
 * Where a reference is in its build; a reference with no row has not been built. `builder` is who builds
 * it: the UICapsule agent or the owner's own agent. `target` is where the build goes: the owner's
 * account, or, for an admin's reference the agent builds, a pull request on the repo (`pullRequestUrl`).
 */
export const referenceBuild = sqliteTable(
  "reference_build",
  {
    builder: text("builder", { enum: ["agent", "owner"] }).notNull(),
    referenceId: text("reference_id")
      .primaryKey()
      .references(() => reference.id, { onDelete: "cascade" }),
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
      enum: ["building", "built", "failed"],
    }).notNull(),
    target: text("target", { enum: ["account", "repository"] })
      .default("account")
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("reference_build_session_idx").on(table.sessionId)],
);

/** Anonymous writes per client per window, so visitors can't flood the request issues. */
export const anonymousWrite = sqliteTable("anonymous_write", {
  count: integer("count").notNull(),
  key: text("key").primaryKey(),
  windowStart: integer("window_start", { mode: "timestamp_ms" }).notNull(),
});
