import "server-only";
import { buildStatusesBefore } from "@repo/contract/reference/build-status";
import type { BuildStatus } from "@repo/contract/reference/build-status";
import { getDb } from "@repo/db/drizzle-client";
import { reference, referenceBuild } from "@repo/db/drizzle-schema-reference";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import { canMoveReference } from "@repo/contract/reference/reference-schema";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";
import type { DbExecutor } from "../db-executor.ts";
import { and, count, desc, eq, gte, inArray, isNotNull, lt, lte, or, sql } from "drizzle-orm";
import type { SQLiteUpdateSetSource } from "drizzle-orm/sqlite-core";

type ReferenceRow = typeof reference.$inferSelect;

const selectBuilds = () =>
  getDb()
    .select({
      build: referenceBuild,
      component: { name: contentComponent.name, slug: contentComponent.slug },
    })
    .from(referenceBuild)
    .leftJoin(contentComponent, eq(contentComponent.id, referenceBuild.componentId))
    .orderBy(desc(referenceBuild.createdAt));

export type BuildRecord = Awaited<ReturnType<typeof selectBuilds>>[number];

const withBuilds = async (rows: ReferenceRow[]) => {
  const ids = rows.map((row) => row.id);

  const builds =
    ids.length === 0 ? [] : await selectBuilds().where(inArray(referenceBuild.referenceId, ids));

  const byReference = new Map<string, BuildRecord[]>();

  for (const record of builds) {
    const key = record.build.referenceId ?? "";
    const group = byReference.get(key);

    if (group) {
      group.push(record);
    } else {
      byReference.set(key, [record]);
    }
  }

  return rows.map((row) => ({ builds: byReference.get(row.id) ?? [], reference: row }));
};

const one = async (rows: ReferenceRow[]) => {
  const [record] = await withBuilds(rows);

  return record;
};

export const countOwnReferences = async (userId: string) =>
  await getDb().$count(reference, eq(reference.userId, userId));

export const insertReference = async (values: typeof reference.$inferInsert) => {
  const [row] = await getDb().insert(reference).values(values).onConflictDoNothing().returning();

  return row;
};

export const findOwnReferenceByLink = async (userId: string, linkKey: string) => {
  const [row] = await getDb()
    .select({ id: reference.id })
    .from(reference)
    .where(and(eq(reference.userId, userId), eq(reference.linkKey, linkKey)))
    .limit(1);

  return row;
};

export const findReference = async (id: string) =>
  await one(await getDb().select().from(reference).where(eq(reference.id, id)).limit(1));

export type ReferenceRecord = NonNullable<Awaited<ReturnType<typeof findReference>>>;

export const findOwnReference = async (userId: string, id: string) =>
  await one(
    await getDb()
      .select()
      .from(reference)
      .where(and(eq(reference.userId, userId), eq(reference.id, id)))
      .limit(1),
  );

export const listOwnReferences = async (userId: string) =>
  await withBuilds(
    await getDb()
      .select()
      .from(reference)
      .where(eq(reference.userId, userId))
      .orderBy(desc(reference.createdAt)),
  );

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

/** Starts a build: `queued` for an agent, or `ready` for one the owner's own agent published. */
export const insertBuild = async (
  values: Pick<
    typeof referenceBuild.$inferInsert,
    "builder" | "referenceId" | "status" | "target" | "userId"
  > &
    Partial<Pick<typeof referenceBuild.$inferInsert, "componentId">>,
  db: DbExecutor = getDb(),
) => {
  const [row] = await db
    .insert(referenceBuild)
    .values({ ...values, id: crypto.randomUUID() })
    .returning();

  if (!row) {
    throw new Error("The build was not saved");
  }

  return row;
};

/**
 * Moves a build to `status`, only from a status it may come from (`BUILD_TRANSITIONS`), with what
 * the move records. Returns the build, or nothing when it was not in a status that may move there.
 */
export const moveBuild = async (
  id: string,
  status: BuildStatus,
  values: Partial<
    Pick<
      typeof referenceBuild.$inferInsert,
      "componentId" | "error" | "pullRequestUrl" | "sessionId"
    >
  > = {},
  db: DbExecutor = getDb(),
) => {
  const [row] = await db
    .update(referenceBuild)
    .set({ ...values, status, updatedAt: new Date() })
    .where(
      and(eq(referenceBuild.id, id), inArray(referenceBuild.status, buildStatusesBefore(status))),
    )
    .returning();

  return row;
};

/** Removes a build that was never admitted, so it leaves no trace on its reference. */
export const deleteBuild = async (id: string) => {
  await getDb().delete(referenceBuild).where(eq(referenceBuild.id, id));
};

/** One build by its id. */
export const findBuild = async (id: string, db: DbExecutor = getDb()) => {
  const [row] = await db.select().from(referenceBuild).where(eq(referenceBuild.id, id)).limit(1);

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

/** A build of `referenceId` that already published `componentId`, if one did. */
export const findBuildOfComponent = async (
  referenceId: string,
  componentId: string,
  db: DbExecutor = getDb(),
) => {
  const [row] = await db
    .select()
    .from(referenceBuild)
    .where(
      and(eq(referenceBuild.referenceId, referenceId), eq(referenceBuild.componentId, componentId)),
    )
    .limit(1);

  return row;
};

/** How long a queued build may wait for its session before it counts as never started. */
export const QUEUED_NEVER_STARTS_AFTER_MS = 5 * 60 * 1000;

/**
 * Builds the UICapsule agent started into one account since `since`, its deleted references' builds
 * included: every build that got a session, and every one still queued that may yet get one. A start
 * that failed or went stale before a session existed costs nothing, and an admin's builds into the
 * repo are not the account's, so neither is counted.
 */
export const countAgentBuildsSince = async (
  userId: string,
  since: Date,
  { now = Date.now(), upTo }: { now?: number; upTo?: { createdAt: Date; id: string } } = {},
) => {
  const [row] = await getDb()
    .select({ builds: count() })
    .from(referenceBuild)
    .where(
      and(
        eq(referenceBuild.userId, userId),
        eq(referenceBuild.builder, "agent"),
        eq(referenceBuild.target, "account"),
        gte(referenceBuild.createdAt, since),
        upTo === undefined
          ? undefined
          : or(
              lt(referenceBuild.createdAt, upTo.createdAt),
              and(eq(referenceBuild.createdAt, upTo.createdAt), lte(referenceBuild.id, upTo.id)),
            ),
        or(
          isNotNull(referenceBuild.sessionId),
          and(
            eq(referenceBuild.status, "queued"),
            gte(referenceBuild.createdAt, new Date(now - QUEUED_NEVER_STARTS_AFTER_MS)),
          ),
        ),
      ),
    );

  return row?.builds ?? 0;
};
