import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { user } from "./drizzle-schema-auth.ts";
import { nowMs } from "./now-ms.ts";

// WARNING: keep in step with REFERENCE_STATUSES in @repo/contract/reference/reference-schema (db can't import contract); status-enums.test.ts in @repo/service fails on drift.
const REFERENCE_STATUSES = ["saved", "enriching", "ready", "failed"] as const;

// WARNING: keep in step with BUILD_STATUSES in @repo/contract/reference/build-status (db can't import contract); status-enums.test.ts in @repo/service fails on drift.
const RUN_STATUSES = ["queued", "building", "ready", "failed"] as const;

/**
 * Everything an account keeps for an agent to work from, one row each, of either `kind`. Both have a
 * name, a note, tags and a `visibility`: a `private` one is its owner's alone; a `public` one is on
 * their profile and in everyone's search. The featured components are not rows: their source is the
 * repo's `references/` folder.
 *
 * A `capture` is something seen on a page and saved: a screenshot, a video or a link, who made the
 * original (`author`), and where it came from, with the picked element's computed `spec` and what the
 * page said about itself (`post`). Public, it is shown without the captured markup, selector and
 * styles. `status` is where it is after its save: `saved`, `enriching` while its workflow run fetches
 * its media and fills its blank fields, then `ready` or `failed`. Every signed-in account's capture,
 * the admin's included, is kept here; only a visitor's is filed as a GitHub issue instead. Its files
 * live in Blob under `references/<userId>/<id>/`. `linkKey` is set on every save with only a link (no
 * files, no picked element; `@repo/contract/reference/link-key`), and is unique per account, so two
 * shares of one page, however close together, keep one capture. `visualDescription` is what the model
 * saw in its files, kept whatever the owner wrote, so a search by look or feel finds it, and
 * `visualTags` the shared tags (`@repo/contract/reference/shared-tags`) it picked, so a tag filter does.
 *
 * A `component` is a working component published to the account: its `slug` there and the uploaded
 * `bundle` it serves, both always set, and always `ready`. Publishing the slug again points it at a new
 * bundle. A private one opens only through its owner's keyed link. `componentCapture` names the
 * captures it was made from, and `agentRun` the UICapsule agent's run that made it, if one did.
 *
 * `updatedAt` is when the row last changed, or null for one saved before the column existed.
 */
export const reference = sqliteTable(
  "reference",
  {
    author: text("author", { mode: "json" }).$type<{ name: string; url: string }>(),
    bundle: text("bundle"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(nowMs()).notNull(),
    description: text("description").notNull(),
    edited: text("edited", { mode: "json" }).$type<string[]>().default([]).notNull(),
    files: text("files", { mode: "json" }).$type<string[]>().notNull(),
    html: text("html"),
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["capture", "component"] })
      .default("capture")
      .notNull(),
    linkKey: text("link_key"),
    name: text("name").notNull(),
    pageUrl: text("page_url"),
    post: text("post", { mode: "json" }).$type<object>(),
    links: text("links", { mode: "json" }).$type<string[]>().notNull(),
    selector: text("selector"),
    slug: text("slug"),
    spec: text("spec", { mode: "json" }).$type<object>(),
    status: text("status", { enum: REFERENCE_STATUSES }).default("ready").notNull(),
    tags: text("tags", { mode: "json" }).$type<string[]>().default([]).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).$onUpdate(() => new Date()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    visibility: text("visibility", { enum: ["private", "public"] })
      .notNull()
      .default("private"),
    visualDescription: text("visual_description"),
    visualTags: text("visual_tags", { mode: "json" }).$type<string[]>().default([]).notNull(),
  },
  (table) => [
    index("reference_user_created_idx").on(table.userId, table.createdAt),
    uniqueIndex("reference_user_link_idx").on(table.userId, table.linkKey),
    uniqueIndex("reference_user_slug_idx").on(table.userId, table.slug),
  ],
);

/**
 * Which captures a component was made from: a component draws on any number of captures, and a capture
 * is built any number of times. Deleting either side drops the link and leaves the other.
 */
export const componentCapture = sqliteTable(
  "component_capture",
  {
    captureId: text("capture_id")
      .notNull()
      .references(() => reference.id, { onDelete: "cascade" }),
    componentId: text("component_id")
      .notNull()
      .references(() => reference.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.componentId, table.captureId] }),
    index("component_capture_capture_idx").on(table.captureId),
  ],
);

/**
 * One run of the UICapsule agent: its attempt at turning a capture into a component. It is not a
 * reference, since nobody looks for one: it holds how the attempt went, and counts against its
 * owner's monthly quota, so it outlives both the capture and the component.
 *
 * `status` moves `queued` (row made, agent session not started) → `building` (session bound; one
 * session binds one run, so `session_id` is unique) → `ready` or `failed`, and never back: see
 * `@repo/contract/reference/build-status`. `target` is where its result goes: the owner's account
 * (`componentId` once published) or, for an admin's capture, a pull request on the repo
 * (`pullRequestUrl`).
 */
export const agentRun = sqliteTable(
  "agent_run",
  {
    captureId: text("capture_id").references(() => reference.id, { onDelete: "set null" }),
    componentId: text("component_id").references(() => reference.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(nowMs()).notNull(),
    error: text("error"),
    id: text("id").primaryKey(),
    pullRequestUrl: text("pull_request_url"),
    sessionId: text("session_id"),
    status: text("status", { enum: RUN_STATUSES }).notNull(),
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
    index("agent_run_capture_idx").on(table.captureId),
    uniqueIndex("agent_run_session_idx").on(table.sessionId),
    index("agent_run_user_created_idx").on(table.userId, table.createdAt),
  ],
);

/** Uses per client, bucket and hour: requests a visitor files, its uploads, problems an agent reports, and paid searches (`hourly-allowance.ts`). */
export const anonymousWrite = sqliteTable("anonymous_write", {
  count: integer("count").notNull(),
  key: text("key").primaryKey(),
  windowStart: integer("window_start", { mode: "timestamp_ms" }).notNull(),
});
