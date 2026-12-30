import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { reference } from "./drizzle-schema-reference.ts";
import { nowMs } from "./now-ms.ts";

// WARNING: keep in step with BUILD_STATUSES in @repo/contract/build/build-status (db can't import contract); status-enums.test.ts in @repo/service fails on drift.
const BUILD_STATUSES = ["queued", "building", "ready", "failed"] as const;

/**
 * One build: a component someone made, or an agent's attempt at one. The featured builds, the
 * gallery, are not rows: their source is the repo's `builds/` folder. `buildReference` links a
 * build to every reference it was made from.
 *
 * `status` moves `queued` (row made, agent session not started) → `building` (session bound; one
 * session binds one build, so `session_id` is unique) → `ready` or `failed`, and never back: see
 * `@repo/contract/build/build-status`. A build the owner's own agent publishes is `ready` from the
 * start. `builder` is who builds it: the UICapsule agent or the owner's own agent. `target` is where
 * it goes: the owner's account or, for an admin's reference the agent builds, a pull request on the
 * repo (`pullRequestUrl`).
 *
 * Published, a build has a `slug` on its owner's account, the uploaded `bundle` it serves and
 * `publishedAt`, all three set together; publishing the slug again points it at a new bundle. A
 * private one opens only through its owner's keyed link; a public one is on their profile and in
 * everyone's search. Taken down, an agent's build loses those three but keeps its row, so it still
 * counts against the monthly quota.
 */
export const build = sqliteTable(
  "build",
  {
    builder: text("builder", { enum: ["agent", "owner"] }).notNull(),
    bundle: text("bundle"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(nowMs()).notNull(),
    description: text("description").notNull().default(""),
    error: text("error"),
    id: text("id").primaryKey(),
    name: text("name").notNull().default(""),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    pullRequestUrl: text("pull_request_url"),
    sessionId: text("session_id"),
    slug: text("slug"),
    status: text("status", { enum: BUILD_STATUSES }).notNull(),
    tags: text("tags", { mode: "json" }).$type<string[]>().default([]).notNull(),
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
    visibility: text("visibility", { enum: ["private", "public"] })
      .notNull()
      .default("private"),
  },
  (table) => [
    uniqueIndex("build_user_slug_idx").on(table.userId, table.slug),
    uniqueIndex("build_session_idx").on(table.sessionId),
    index("build_user_created_idx").on(table.userId, table.createdAt),
    index("build_updated_idx").on(table.updatedAt),
  ],
);

/**
 * Which references a build was made from: a build draws on any number of references, and a reference
 * is built any number of times. Deleting either side drops the link and leaves the other.
 */
export const buildReference = sqliteTable(
  "build_reference",
  {
    buildId: text("build_id")
      .notNull()
      .references(() => build.id, { onDelete: "cascade" }),
    referenceId: text("reference_id")
      .notNull()
      .references(() => reference.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.buildId, table.referenceId] }),
    index("build_reference_reference_idx").on(table.referenceId),
  ],
);
