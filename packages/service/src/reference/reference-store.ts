import "server-only";
import { buildStatusesBefore } from "@repo/contract/reference/build-status";
import type { BuildStatus } from "@repo/contract/reference/build-status";
import { getDb } from "@repo/db/drizzle-client";
import { reference, referenceBuild } from "@repo/db/drizzle-schema-reference";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import {
  canMoveReference,
  REFERENCE_MAX_TAGS,
  SETTLING_STATUSES,
} from "@repo/contract/reference/reference-schema";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";
import { STALE_AFTER_MS } from "@repo/contract/reference/stale-after";
import type { DbExecutor } from "../db-executor.ts";
import { and, count, desc, eq, gte, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import type { SQLiteUpdateSetSource } from "drizzle-orm/sqlite-core";

import { savedUpTo } from "../save-order.ts";
import type { Saved } from "../save-order.ts";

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

/**
 * An account's references, or with `upTo` only those saved up to and including that one: a save
 * counted in order with the saves before it, so two at once can't both slip under a cap.
 */
export const countOwnReferences = async (userId: string, { upTo }: { upTo?: Saved } = {}) =>
  await getDb().$count(reference, and(eq(reference.userId, userId), savedUpTo(reference, upTo)));

/**
 * Saves a reference, or nothing when the account already keeps one for its page (`linkKey`): only
 * that conflict is absorbed, so any other still throws.
 */
export const insertReference = async (values: typeof reference.$inferInsert) => {
  const [row] = await getDb()
    .insert(reference)
    .values(values)
    .onConflictDoNothing({ target: [reference.userId, reference.linkKey] })
    .returning();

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

const withEdited = (fields: string[]) =>
  sql`(SELECT json_group_array(value) FROM (SELECT value FROM json_each(${reference.edited}) UNION SELECT value FROM json_each(${JSON.stringify(fields)})))`;

/**
 * Changes an owner's reference, noting each field written in `edited`, so a save's background step
 * still running never writes over it, even to put back a field the owner cleared.
 */
export const updateOwnReference = async (
  userId: string,
  id: string,
  values: Partial<Pick<typeof reference.$inferInsert, "author" | "description" | "name" | "tags">>,
) => {
  const [row] = await getDb()
    .update(reference)
    .set({ ...values, edited: withEdited(Object.keys(values)) })
    .where(and(eq(reference.userId, userId), eq(reference.id, id)))
    .returning({ id: reference.id });

  return row;
};

/**
 * Puts tags a reference lacks before the ones it has, an owner's edit like `updateOwnReference`'s.
 * They are merged with the row's own inside the update, so two at once keep both. Nothing is
 * written, and nothing returned, when the reference is gone or would hold more than
 * `REFERENCE_MAX_TAGS`.
 */
export const addOwnTags = async (userId: string, id: string, tags: string[]) => {
  const merged = sql<
    string[]
  >`(SELECT json_group_array(value) FROM (SELECT value FROM (SELECT 0 AS part, key, value FROM json_each(${JSON.stringify(tags)}) WHERE value NOT IN (SELECT value FROM json_each(${reference.tags})) UNION ALL SELECT 1 AS part, key, value FROM json_each(${reference.tags})) ORDER BY part, key))`;

  const [row] = await getDb()
    .update(reference)
    .set({ edited: withEdited(["tags"]), tags: merged })
    .where(
      and(
        eq(reference.userId, userId),
        eq(reference.id, id),
        sql`json_array_length(${merged}) <= ${REFERENCE_MAX_TAGS}`,
      ),
    )
    .returning({ id: reference.id });

  return row;
};

/**
 * Moves a reference from one status to the next, writing `values` with it in the same update (a
 * value can be SQL that reads the row as it is then). It moves only a reference
 * still in `from` (or one of them), so no step is skipped or run twice; undefined when it didn't
 * move (the reference is gone, or already elsewhere).
 */
export const moveReference = async (
  userId: string,
  id: string,
  { from, to }: { from: ReferenceStatus | readonly ReferenceStatus[]; to: ReferenceStatus },
  values: Partial<
    Pick<
      SQLiteUpdateSetSource<typeof reference>,
      "author" | "description" | "files" | "name" | "post" | "tags"
    >
  > = {},
) => {
  const froms = [from].flat();
  const refused = froms.find((status) => !canMoveReference(status, to));

  if (refused !== undefined) {
    throw new Error(`A reference can't move from ${refused} to ${to}`);
  }

  const [row] = await getDb()
    .update(reference)
    .set({ ...values, status: to })
    .where(
      and(eq(reference.userId, userId), eq(reference.id, id), inArray(reference.status, froms)),
    )
    .returning({ id: reference.id });

  return row;
};

const QUEUED_TIMED_OUT = "The agent did not start. Try again.";

const BUILDING_TIMED_OUT = "The build timed out: its agent stopped reporting. Try again.";

/**
 * Fails an account's stranded rows, so the database, the quota and the page agree: a reference
 * still settling past `STALE_AFTER_MS.settling` from its save (its background step starts in that
 * request, so the save is when it entered its state), and a build queued or building past its
 * bound from when it entered that state (`updatedAt`). One conditional update per table, each the
 * same compare-and-set a single move makes.
 */
export const failStranded = async (userId: string, now = Date.now()) => {
  const db = getDb();

  await Promise.all([
    db
      .update(reference)
      .set({ status: "failed" })
      .where(
        and(
          eq(reference.userId, userId),
          inArray(reference.status, SETTLING_STATUSES),
          lt(reference.createdAt, new Date(now - STALE_AFTER_MS.settling)),
        ),
      ),
    db
      .update(referenceBuild)
      .set({
        error: sql`CASE ${referenceBuild.status} WHEN 'queued' THEN ${QUEUED_TIMED_OUT} ELSE ${BUILDING_TIMED_OUT} END`,
        status: "failed",
        updatedAt: new Date(now),
      })
      .where(
        and(
          eq(referenceBuild.userId, userId),
          or(
            and(
              eq(referenceBuild.status, "queued"),
              lt(referenceBuild.updatedAt, new Date(now - STALE_AFTER_MS.queued)),
            ),
            and(
              eq(referenceBuild.status, "building"),
              lt(referenceBuild.updatedAt, new Date(now - STALE_AFTER_MS.building)),
            ),
          ),
        ),
      ),
  ]);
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

/** The build an agent session is bound to, if it is bound to one: a session binds one build at most. */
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

/**
 * Builds the UICapsule agent started into one account since `since`, its deleted references' builds
 * included: every build that got a session (a timed-out one too, since its sandbox ran), and every
 * one still queued that may yet get one. A start that failed before a session existed costs
 * nothing, and an admin's builds into the repo are not the account's, so neither is counted. Fail
 * the account's stranded builds first (`failStranded`), or a queued one that never started counts.
 */
export const countAgentBuildsSince = async (
  userId: string,
  since: Date,
  { upTo }: { upTo?: Saved } = {},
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
        savedUpTo(referenceBuild, upTo),
        or(isNotNull(referenceBuild.sessionId), eq(referenceBuild.status, "queued")),
      ),
    );

  return row?.builds ?? 0;
};
