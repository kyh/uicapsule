import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { nowMs } from "./now-ms.ts";

// WARNING: keep in step with REFERENCE_STATUSES in @repo/contract/reference/reference-schema (db can't import contract); status-enums.test.ts in @repo/service fails on drift.
const REFERENCE_STATUSES = ["saved", "enriching", "ready", "failed"] as const;

/**
 * Something seen on a page and saved to be built: a screenshot, what the user wrote, its tags, who
 * made the original (`author`), and where it came from, with the picked element's computed `spec` and
 * what the page said about itself (`post`). `status` is where it is after its save: `saved`, `enriching`
 * while its workflow run fetches its media and fills its blank fields, then `ready` or `failed`. Every signed-in account's reference, the admin's included, is
 * kept here; only a visitor's is filed as a GitHub issue instead. Its files live in Blob under
 * `references/<userId>/<id>/`. `linkKey` is set on every save with only a link (no files, no
 * picked element; `@repo/contract/reference/link-key`), and is unique per account, so two shares
 * of one page, however close together, keep one reference. `visualDescription` is what the model saw
 * in its files, kept whatever the owner wrote, so a search by look or feel finds it. A `private` one
 * is its owner's alone; a `public` one is on their profile and in everyone's search, without the
 * captured markup, selector and styles.
 */
export const reference = sqliteTable(
  "reference",
  {
    author: text("author", { mode: "json" }).$type<{ name: string; url: string }>(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(nowMs()).notNull(),
    description: text("description").notNull(),
    edited: text("edited", { mode: "json" }).$type<string[]>().default([]).notNull(),
    files: text("files", { mode: "json" }).$type<string[]>().notNull(),
    html: text("html"),
    id: text("id").primaryKey(),
    linkKey: text("link_key"),
    name: text("name").notNull(),
    pageUrl: text("page_url"),
    post: text("post", { mode: "json" }).$type<object>(),
    links: text("links", { mode: "json" }).$type<string[]>().notNull(),
    selector: text("selector"),
    spec: text("spec", { mode: "json" }).$type<object>(),
    status: text("status", { enum: REFERENCE_STATUSES }).default("ready").notNull(),
    tags: text("tags", { mode: "json" }).$type<string[]>().default([]).notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    visibility: text("visibility", { enum: ["private", "public"] })
      .notNull()
      .default("private"),
    visualDescription: text("visual_description"),
  },
  (table) => [
    index("reference_user_created_idx").on(table.userId, table.createdAt),
    uniqueIndex("reference_user_link_idx").on(table.userId, table.linkKey),
  ],
);

/** Uses per client, bucket and hour: requests a visitor files, its uploads, problems an agent reports, and paid searches (`hourly-allowance.ts`). */
export const anonymousWrite = sqliteTable("anonymous_write", {
  count: integer("count").notNull(),
  key: text("key").primaryKey(),
  windowStart: integer("window_start", { mode: "timestamp_ms" }).notNull(),
});
