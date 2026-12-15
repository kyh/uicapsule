import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import { reference, referenceBuild } from "@repo/db/drizzle-schema-reference";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import { canMoveReference } from "@repo/contract/reference/reference-schema";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";
import { and, count, desc, eq, gte, isNotNull, ne, or, sql } from "drizzle-orm";
import type { SQLiteUpdateSetSource } from "drizzle-orm/sqlite-core";

const withBuild = () =>
  getDb()
    .select({
      build: referenceBuild,
      reference,
      component: { name: contentComponent.name, slug: contentComponent.slug },
    })
    .from(reference)
    .leftJoin(referenceBuild, eq(referenceBuild.referenceId, reference.id))
    .leftJoin(contentComponent, eq(contentComponent.id, referenceBuild.componentId));

export const countOwnReferences = async (userId: string) =>
  await getDb().$count(reference, eq(reference.userId, userId));

export const insertReference = async (values: typeof reference.$inferInsert) => {
  const [row] = await getDb().insert(reference).values(values).onConflictDoNothing().returning();

  return row;
};

export const findReference = async (id: string) => {
  const [row] = await withBuild().where(eq(reference.id, id)).limit(1);

  return row;
};

export type ReferenceRecord = NonNullable<Awaited<ReturnType<typeof findReference>>>;

export const findOwnReference = async (userId: string, id: string) => {
  const [row] = await withBuild()
    .where(and(eq(reference.userId, userId), eq(reference.id, id)))
    .limit(1);

  return row;
};

export const listOwnReferences = async (userId: string) =>
  await withBuild().where(eq(reference.userId, userId)).orderBy(desc(reference.createdAt));

/** Every reference's tags on an account, one list per reference. */
export const listOwnTags = async (userId: string) => {
  const rows = await getDb()
    .select({ tags: reference.tags })
    .from(reference)
    .where(eq(reference.userId, userId));

  return rows.map((row) => row.tags);
};

/**
 * Changes an owner's reference, noting each field written in `edited`, so a save's background step
 * still running never writes over it, even to put back a field the owner cleared.
 */
export const updateOwnReference = async (
  userId: string,
  id: string,
  values: Partial<Pick<typeof reference.$inferInsert, "author" | "description" | "name" | "tags">>,
) => {
  const edited = JSON.stringify(Object.keys(values));

  const [row] = await getDb()
    .update(reference)
    .set({
      ...values,
      edited: sql`(SELECT json_group_array(value) FROM (SELECT value FROM json_each(${reference.edited}) UNION SELECT value FROM json_each(${edited})))`,
    })
    .where(and(eq(reference.userId, userId), eq(reference.id, id)))
    .returning({ id: reference.id });

  return row;
};

/**
 * Moves a reference from one status to the next, writing `values` with it in the same update (a
 * value can be SQL that reads the row as it is then). It moves only a reference
 * still in `from`, so no step is skipped or run twice; undefined when it didn't move (the reference is
 * gone, or already elsewhere).
 */
export const moveReference = async (
  userId: string,
  id: string,
  { from, to }: { from: ReferenceStatus; to: ReferenceStatus },
  values: Partial<
    Pick<
      SQLiteUpdateSetSource<typeof reference>,
      "author" | "description" | "files" | "name" | "post" | "tags"
    >
  > = {},
) => {
  if (!canMoveReference(from, to)) {
    throw new Error(`A reference can't move from ${from} to ${to}`);
  }

  const [row] = await getDb()
    .update(reference)
    .set({ ...values, status: to })
    .where(and(eq(reference.userId, userId), eq(reference.id, id), eq(reference.status, from)))
    .returning({ id: reference.id });

  return row;
};

export const deleteOwnReference = async (userId: string, id: string) => {
  const [row] = await getDb()
    .delete(reference)
    .where(and(eq(reference.userId, userId), eq(reference.id, id)))
    .returning({ id: reference.id });

  return row;
};

/** Sets a reference's build, creating it on the first change. */
export const saveBuild = async (
  values: Pick<
    typeof referenceBuild.$inferInsert,
    "builder" | "referenceId" | "status" | "target"
  > &
    Partial<typeof referenceBuild.$inferInsert>,
) => {
  const [row] = await getDb()
    .insert(referenceBuild)
    .values(values)
    .onConflictDoUpdate({
      set: {
        builder: values.builder,
        componentId: values.componentId ?? null,
        error: values.error ?? null,
        pullRequestUrl: values.pullRequestUrl ?? null,
        sessionId: values.sessionId ?? null,
        status: values.status,
        target: values.target,
        updatedAt: new Date(),
      },
      target: referenceBuild.referenceId,
    })
    .returning();

  return row;
};

/** The build an agent session is bound to, if it is bound to one. */
export const findBuildBySession = async (sessionId: string) => {
  const [row] = await getDb()
    .select()
    .from(referenceBuild)
    .where(eq(referenceBuild.sessionId, sessionId))
    .limit(1);

  return row;
};

/** Binds a building reference to the agent session working on it. */
export const bindSession = async (referenceId: string, sessionId: string) => {
  await getDb()
    .update(referenceBuild)
    .set({ sessionId, updatedAt: new Date() })
    .where(and(eq(referenceBuild.referenceId, referenceId), eq(referenceBuild.status, "building")));
};

/**
 * References the UICapsule agent started building into one account since `since`. A start that failed
 * before a session existed costs nothing, and an admin's builds into the repo are not the account's,
 * so neither is counted.
 */
export const countAgentBuildsSince = async (userId: string, since: Date) => {
  const [row] = await getDb()
    .select({ builds: count() })
    .from(referenceBuild)
    .innerJoin(reference, eq(reference.id, referenceBuild.referenceId))
    .where(
      and(
        eq(reference.userId, userId),
        eq(referenceBuild.builder, "agent"),
        eq(referenceBuild.target, "account"),
        gte(referenceBuild.createdAt, since),
        or(ne(referenceBuild.status, "failed"), isNotNull(referenceBuild.sessionId)),
      ),
    );

  return row?.builds ?? 0;
};
