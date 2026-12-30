import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import { build, buildReference } from "@repo/db/drizzle-schema-build";
import { reference } from "@repo/db/drizzle-schema-reference";
import { user } from "@repo/db/drizzle-schema-auth";
import { REFERENCE_MAX_TAGS, referenceMachine } from "@repo/contract/reference/reference-schema";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";
import { STALE_AFTER_MS } from "@repo/contract/reference/stale-after";
import { and, desc, eq, inArray, lt, ne, or, sql } from "drizzle-orm";
import type { SQLiteUpdateSetSource } from "drizzle-orm/sqlite-core";

import { savedUpTo } from "../save-order.ts";
import type { Saved } from "../save-order.ts";

type ReferenceRow = typeof reference.$inferSelect;

export type BuildRecord = typeof build.$inferSelect;

const withBuilds = async (rows: ReferenceRow[]) => {
  const links =
    rows.length === 0
      ? []
      : await getDb()
          .select({ build, referenceId: buildReference.referenceId })
          .from(buildReference)
          .innerJoin(build, eq(build.id, buildReference.buildId))
          .where(
            inArray(
              buildReference.referenceId,
              rows.map((row) => row.id),
            ),
          )
          .orderBy(desc(build.createdAt));

  const byReference = new Map<string, (typeof build.$inferSelect)[]>();

  for (const link of links) {
    byReference.set(link.referenceId, [...(byReference.get(link.referenceId) ?? []), link.build]);
  }

  return rows.map((row) => ({
    builds: byReference.get(row.id) ?? [],
    reference: row,
  }));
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

/** Which of `ids` are references the account keeps. */
export const findOwnReferenceIds = async (userId: string, ids: string[]) => {
  if (ids.length === 0) {
    return [];
  }

  const rows = await getDb()
    .select({ id: reference.id })
    .from(reference)
    .where(and(eq(reference.userId, userId), inArray(reference.id, ids)));

  return rows.map((row) => row.id);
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

/** An account's references, newest first, or with `ids` only those of them. */
export const listOwnReferences = async (userId: string, ids?: string[]) =>
  await withBuilds(
    await getDb()
      .select()
      .from(reference)
      .where(
        and(
          eq(reference.userId, userId),
          ids === undefined ? undefined : inArray(reference.id, ids),
        ),
      )
      .orderBy(desc(reference.createdAt)),
  );

const selectPublic = () =>
  getDb()
    .select({ handle: user.username, reference })
    .from(reference)
    .innerJoin(user, eq(user.id, reference.userId))
    .orderBy(desc(reference.createdAt));

const publicRecords = async (rows: Awaited<ReturnType<typeof selectPublic>>) => {
  const records = await withBuilds(rows.map((row) => row.reference));

  return records.flatMap((record, index) => {
    const handle = rows[index]?.handle ?? null;

    return handle === null ? [] : [{ ...record, handle }];
  });
};

export type PublicReferenceRecord = Awaited<ReturnType<typeof publicRecords>>[number];

/** Public references on one account, newest first. */
export const listPublicReferences = async (handle: string) =>
  await publicRecords(
    await selectPublic().where(and(eq(user.username, handle), eq(reference.visibility, "public"))),
  );

/** Every account's public references but `exceptUserId`'s, newest first, or with `ids` only those of them. */
export const listOthersReferences = async (exceptUserId: string | null, ids?: string[]) =>
  await publicRecords(
    await selectPublic().where(
      and(
        eq(reference.visibility, "public"),
        ids === undefined ? undefined : inArray(reference.id, ids),
        exceptUserId === null ? undefined : ne(reference.userId, exceptUserId),
      ),
    ),
  );

/** One public reference, or undefined when there is none by this id or it is private. */
export const findPublicReference = async (id: string) => {
  const [record] = await publicRecords(
    await selectPublic()
      .where(and(eq(reference.id, id), eq(reference.visibility, "public")))
      .limit(1),
  );

  return record;
};

/** Every reference there is, as its row alone. */
export const listReferenceRows = async () => await getDb().select().from(reference);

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
 * Changes an owner's reference, noting each field written in `edited`, so a save's workflow run
 * still going never writes over it, even to put back a field the owner cleared.
 */
export const updateOwnReference = async (
  userId: string,
  id: string,
  {
    visibility,
    ...values
  }: Partial<Pick<ReferenceRow, "author" | "description" | "name" | "tags" | "visibility">>,
) => {
  const [row] = await getDb()
    .update(reference)
    .set({ ...values, edited: withEdited(Object.keys(values)), visibility })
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
 * Moves a reference to `status`, only from a status it may come from (`referenceMachine`), writing
 * `values` with it in the same update (a value can be SQL that reads the row as it is then).
 * Undefined when it didn't move: the reference is gone, or already elsewhere.
 */
export const moveReference = async (
  userId: string,
  id: string,
  status: ReferenceStatus,
  values: Partial<
    Pick<
      SQLiteUpdateSetSource<typeof reference>,
      "author" | "description" | "files" | "name" | "post" | "tags" | "visualDescription"
    >
  > = {},
) => {
  const [row] = await getDb()
    .update(reference)
    .set({ ...values, status })
    .where(
      and(
        eq(reference.userId, userId),
        eq(reference.id, id),
        inArray(reference.status, referenceMachine.before(status)),
      ),
    )
    .returning({ id: reference.id });

  return row;
};

const QUEUED_TIMED_OUT = "The agent did not start. Try again.";

const BUILDING_TIMED_OUT = "The build timed out: its agent stopped reporting. Try again.";

/**
 * Fails an account's stranded rows, so the database, the quota and the page agree: a reference
 * still settling past `STALE_AFTER_MS.settling` from its save (which starts its workflow run), and a build queued or building past its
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
          inArray(reference.status, referenceMachine.moving),
          lt(reference.createdAt, new Date(now - STALE_AFTER_MS.settling)),
        ),
      ),
    db
      .update(build)
      .set({
        error: sql`CASE ${build.status} WHEN 'queued' THEN ${QUEUED_TIMED_OUT} ELSE ${BUILDING_TIMED_OUT} END`,
        status: "failed",
        updatedAt: new Date(now),
      })
      .where(
        and(
          eq(build.userId, userId),
          or(
            and(
              eq(build.status, "queued"),
              lt(build.updatedAt, new Date(now - STALE_AFTER_MS.queued)),
            ),
            and(
              eq(build.status, "building"),
              lt(build.updatedAt, new Date(now - STALE_AFTER_MS.building)),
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
