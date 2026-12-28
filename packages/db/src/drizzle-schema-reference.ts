import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { nowMs } from "./now-ms.ts";
import { contentComponent } from "./drizzle-schema-component.ts";

// WARNING: keep in step with BUILD_STATUSES in @repo/contract/reference/build-status (db can't import contract); status-enums.test.ts in @repo/service fails on drift.
const BUILD_STATUSES = ["queued", "building", "ready", "failed"] as const;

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
 * of one page, however close together, keep one reference.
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
  },
  (table) => [
    index("reference_user_created_idx").on(table.userId, table.createdAt),
    uniqueIndex("reference_user_link_idx").on(table.userId, table.linkKey),
  ],
);

/**
 * One build: an agent's or the owner's attempt at turning something into a component. A reference
 * has any number of them, each linking back to it; a build with no `referenceId` was built from
 * nothing saved (the repo's gallery components are that, conceptually, though they live as files,
 * not rows). `userId` owns it, so it outlives a deleted reference and still counts against the
 * monthly quota.
 *
 * `status` moves `queued` (row made, agent session not started) → `building` (session bound; one
 * session binds one build, so `session_id` is unique) →
 * `ready` or `failed`, and never back: see `@repo/contract/reference/build-status`. A build the
 * owner's own agent publishes is `ready` from the start. `builder` is who builds it: the UICapsule
 * agent or the owner's own agent. `target` is where it goes: the owner's account (`componentId`
 * once published) or, for an admin's reference the agent builds, a pull request on the repo
 * (`pullRequestUrl`).
 */
export const referenceBuild = sqliteTable(
  "reference_build",
  {
    builder: text("builder", { enum: ["agent", "owner"] }).notNull(),
    componentId: text("component_id").references(() => contentComponent.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(nowMs()).notNull(),
    error: text("error"),
    id: text("id").primaryKey(),
    pullRequestUrl: text("pull_request_url"),
    referenceId: text("reference_id").references(() => reference.id, { onDelete: "set null" }),
    sessionId: text("session_id"),
    status: text("status", { enum: BUILD_STATUSES }).notNull(),
    target: text("target", { enum: ["account", "repository"] })
      .default("account")
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(nowMs())
      .$onUpdate(() => new Date())
      .notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("reference_build_reference_idx").on(table.referenceId, table.createdAt),
    uniqueIndex("reference_build_session_idx").on(table.sessionId),
    index("reference_build_user_created_idx").on(table.userId, table.createdAt),
  ],
);

/** Uses per client, bucket and hour: requests a visitor files, its uploads, problems an agent reports, and paid searches (`hourly-allowance.ts`). */
export const anonymousWrite = sqliteTable("anonymous_write", {
  count: integer("count").notNull(),
  key: text("key").primaryKey(),
  windowStart: integer("window_start", { mode: "timestamp_ms" }).notNull(),
});
