import "server-only";
import { db } from "@repo/db/drizzle-client";
import { bookmark } from "@repo/db/drizzle-schema-bookmark";
import { and, desc, eq } from "drizzle-orm";

export type BookmarkRow = typeof bookmark.$inferSelect;

export const countBookmarks = async (userId: string) =>
  await db.$count(bookmark, eq(bookmark.userId, userId));

export const insertBookmark = async (values: typeof bookmark.$inferInsert) => {
  const [row] = await db.insert(bookmark).values(values).returning();

  return row;
};

export const listOwnBookmarks = async (userId: string) =>
  await db
    .select()
    .from(bookmark)
    .where(eq(bookmark.userId, userId))
    .orderBy(desc(bookmark.createdAt));

export const findOwnBookmark = async (userId: string, id: string) => {
  const [row] = await db
    .select()
    .from(bookmark)
    .where(and(eq(bookmark.userId, userId), eq(bookmark.id, id)))
    .limit(1);

  return row;
};

export const deleteOwnBookmark = async (userId: string, id: string) => {
  const [row] = await db
    .delete(bookmark)
    .where(and(eq(bookmark.userId, userId), eq(bookmark.id, id)))
    .returning({ id: bookmark.id });

  return row;
};
