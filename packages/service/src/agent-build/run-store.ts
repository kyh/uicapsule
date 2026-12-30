import "server-only";
import { buildMachine } from "@repo/contract/reference/build-status";
import type { BuildStatus } from "@repo/contract/reference/build-status";
import { STALE_AFTER_MS } from "@repo/contract/reference/stale-after";
import { getDb } from "@repo/db/drizzle-client";
import { agentRun } from "@repo/db/drizzle-schema-reference";
import { and, eq, gte, inArray, isNotNull, lt, or, sql } from "drizzle-orm";

import type { DbExecutor } from "../db-executor.ts";
import { savedUpTo } from "../save-order.ts";
import type { Saved } from "../save-order.ts";

export type RunRow = typeof agentRun.$inferSelect;

/** Queues a run of the UICapsule agent on one capture. */
export const insertRun = async (values: Pick<RunRow, "captureId" | "target" | "userId">) => {
  const [row] = await getDb()
    .insert(agentRun)
    .values({ ...values, id: crypto.randomUUID(), status: "queued" })
    .returning();

  if (!row) {
    throw new Error("The run was not saved");
  }

  return row;
};

/**
 * Moves a run to `status`, only from a status it may come from (`buildMachine`), with what the move
 * records. Returns the run, or nothing when it was not in a status that may move there.
 */
export const moveRun = async (
  id: string,
  status: BuildStatus,
  values: Partial<Pick<RunRow, "componentId" | "error" | "pullRequestUrl" | "sessionId">> = {},
  db: DbExecutor = getDb(),
) => {
  const [row] = await db
    .update(agentRun)
    .set({ ...values, status, updatedAt: new Date() })
    .where(and(eq(agentRun.id, id), inArray(agentRun.status, buildMachine.before(status))))
    .returning();

  return row;
};

/** Removes a run that was never admitted, so it leaves no trace on its capture. */
export const deleteRun = async (id: string) => {
  await getDb().delete(agentRun).where(eq(agentRun.id, id));
};

/** One run by its id. */
export const findRun = async (id: string, db: DbExecutor = getDb()) => {
  const [row] = await db.select().from(agentRun).where(eq(agentRun.id, id)).limit(1);

  return row;
};

/** The run an agent session is bound to, if it is bound to one: a session binds one run at most. */
export const findRunBySession = async (sessionId: string) => {
  const [row] = await getDb()
    .select()
    .from(agentRun)
    .where(eq(agentRun.sessionId, sessionId))
    .limit(1);

  return row;
};

/**
 * Runs of the UICapsule agent into one account since `since`, those whose capture or component is
 * gone included: every run that got a session (a timed-out one too, since its sandbox ran), and every
 * one still queued that may yet get one. A start that failed before a session existed costs
 * nothing, and an admin's runs into the repo are not the account's, so neither is counted. Fail
 * the account's stranded runs first (`failStrandedRuns`), or a queued one that never started counts.
 */
export const countRunsSince = async (
  userId: string,
  since: Date,
  { upTo }: { upTo?: Saved } = {},
) =>
  await getDb().$count(
    agentRun,
    and(
      eq(agentRun.userId, userId),
      eq(agentRun.target, "account"),
      gte(agentRun.createdAt, since),
      savedUpTo(agentRun, upTo),
      or(isNotNull(agentRun.sessionId), eq(agentRun.status, "queued")),
    ),
  );

const QUEUED_TIMED_OUT = "The agent did not start. Try again.";

const BUILDING_TIMED_OUT = "The build timed out: its agent stopped reporting. Try again.";

/**
 * Fails an account's runs queued or building past their bound (`STALE_AFTER_MS`) from when they
 * entered that state (`updatedAt`), in one conditional update: the same compare-and-set a single
 * move makes.
 */
export const failStrandedRuns = async (userId: string, now = Date.now()) => {
  await getDb()
    .update(agentRun)
    .set({
      error: sql`CASE ${agentRun.status} WHEN 'queued' THEN ${QUEUED_TIMED_OUT} ELSE ${BUILDING_TIMED_OUT} END`,
      status: "failed",
      updatedAt: new Date(now),
    })
    .where(
      and(
        eq(agentRun.userId, userId),
        or(
          and(
            eq(agentRun.status, "queued"),
            lt(agentRun.updatedAt, new Date(now - STALE_AFTER_MS.queued)),
          ),
          and(
            eq(agentRun.status, "building"),
            lt(agentRun.updatedAt, new Date(now - STALE_AFTER_MS.building)),
          ),
        ),
      ),
    );
};
