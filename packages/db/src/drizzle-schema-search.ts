import { blob, index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const searchComponent = sqliteTable(
  "search_component",
  {
    addedAt: text("added_at").notNull(),
    digest: text("digest").notNull(),
    embedding: blob("embedding"),
    grid: blob("grid"),
    installable: integer("installable", { mode: "boolean" }).notNull(),
    metadata: text("metadata").notNull(),
    name: text("name").notNull(),
    slug: text("slug").primaryKey(),
    terms: text("terms").notNull(),
  },
  (t) => [index("search_newest").on(t.addedAt, t.slug)],
);

const parent = () =>
  text("slug")
    .notNull()
    .references(() => searchComponent.slug, { onDelete: "cascade" });

export const searchTag = sqliteTable(
  "search_tag",
  {
    slug: parent(),
    tag: text("tag").notNull(),
  },
  (t) => [primaryKey({ columns: [t.slug, t.tag] }), index("search_by_tag").on(t.tag, t.slug)],
);

export const searchColor = sqliteTable(
  "search_color",
  {
    a: real("a").notNull(),
    b: real("b").notNull(),
    lightness: real("lightness").notNull(),
    position: integer("position").notNull(),
    slug: parent(),
    weight: real("weight").notNull(),
  },
  (t) => [primaryKey({ columns: [t.slug, t.position] })],
);

export const searchPreview = sqliteTable("search_preview", {
  jpeg: text("jpeg").notNull(),
  slug: parent().primaryKey(),
});
