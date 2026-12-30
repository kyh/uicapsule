import { blob, index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { build } from "./drizzle-schema-build.ts";
import { reference } from "./drizzle-schema-reference.ts";

/**
 * One row per thing search can find: a featured build by its gallery slug, an account's published
 * build (`buildId`) or a reference (`referenceId`). Derived data, rebuilt from its source at any time.
 * It never says who may see an entry: a search joins the source row and reads its owner and
 * visibility there, so a build made private is gone from everyone else's search at once.
 */
export const searchEntry = sqliteTable(
  "search_entry",
  {
    addedAt: text("added_at").notNull(),
    buildId: text("build_id")
      .unique()
      .references(() => build.id, { onDelete: "cascade" }),
    digest: text("digest").notNull(),
    embedding: blob("embedding"),
    grid: blob("grid"),
    id: text("id").primaryKey(),
    installable: integer("installable", { mode: "boolean" }).notNull(),
    metadata: text("metadata").notNull(),
    name: text("name").notNull(),
    referenceId: text("reference_id")
      .unique()
      .references(() => reference.id, { onDelete: "cascade" }),
    terms: text("terms").notNull(),
  },
  (t) => [index("search_entry_newest").on(t.addedAt, t.id)],
);

const parent = () =>
  text("entry_id")
    .notNull()
    .references(() => searchEntry.id, { onDelete: "cascade" });

export const searchEntryTag = sqliteTable(
  "search_entry_tag",
  {
    entryId: parent(),
    tag: text("tag").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.entryId, t.tag] }),
    index("search_entry_by_tag").on(t.tag, t.entryId),
  ],
);

export const searchEntryColor = sqliteTable(
  "search_entry_color",
  {
    a: real("a").notNull(),
    b: real("b").notNull(),
    entryId: parent(),
    lightness: real("lightness").notNull(),
    position: integer("position").notNull(),
    weight: real("weight").notNull(),
  },
  (t) => [primaryKey({ columns: [t.entryId, t.position] })],
);

export const searchEntryPreview = sqliteTable("search_entry_preview", {
  entryId: parent().primaryKey(),
  jpeg: text("jpeg").notNull(),
});
