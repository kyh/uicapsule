import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import { capture, captureBuild } from "@repo/db/drizzle-schema-capture";
import { captureKey } from "@repo/contract/capture/capture-schema";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import { and, asc, count, desc, eq, gte, isNotNull, isNull, ne, or } from "drizzle-orm";

const withBuild = () =>
  getDb()
    .select({
      build: captureBuild,
      capture,
      component: { name: contentComponent.name, slug: contentComponent.slug },
    })
    .from(capture)
    .leftJoin(captureBuild, eq(captureBuild.captureId, capture.id))
    .leftJoin(contentComponent, eq(contentComponent.id, captureBuild.componentId));

export const countOwnCaptures = async (userId: string) =>
  await getDb().$count(capture, eq(capture.userId, userId));

export const insertCapture = async (values: typeof capture.$inferInsert) => {
  const [row] = await getDb().insert(capture).values(values).onConflictDoNothing().returning();

  return row;
};

export const findCapture = async (id: string) => {
  const [row] = await withBuild().where(eq(capture.id, id)).limit(1);

  return row;
};

export type CaptureRecord = NonNullable<Awaited<ReturnType<typeof findCapture>>>;

export const findOwnCapture = async (userId: string, id: string) => {
  const [row] = await withBuild()
    .where(and(eq(capture.userId, userId), eq(capture.id, id)))
    .limit(1);

  return row;
};

export const listOwnCaptures = async (userId: string) =>
  await withBuild().where(eq(capture.userId, userId)).orderBy(desc(capture.createdAt));

/** The public build queue: anonymous captures whose build is in `status`, oldest first. */
export const listPublicQueue = async (status: (typeof captureBuild.$inferSelect)["status"]) =>
  await withBuild()
    .where(and(isNull(capture.userId), eq(captureBuild.status, status)))
    .orderBy(asc(capture.createdAt));

export const deleteOwnCapture = async (userId: string, id: string) => {
  const [row] = await getDb()
    .delete(capture)
    .where(and(eq(capture.userId, userId), eq(capture.id, id)))
    .returning({ id: capture.id });

  return row;
};

/** Sets a capture's build, creating it on the first change. */
export const saveBuild = async (
  values: Pick<typeof captureBuild.$inferInsert, "builder" | "captureId" | "status"> &
    Partial<typeof captureBuild.$inferInsert>,
) => {
  const [row] = await getDb()
    .insert(captureBuild)
    .values(values)
    .onConflictDoUpdate({
      set: {
        builder: values.builder,
        componentId: values.componentId ?? null,
        error: values.error ?? null,
        pullRequestUrl: values.pullRequestUrl ?? null,
        sessionId: values.sessionId ?? null,
        status: values.status,
        updatedAt: new Date(),
      },
      target: captureBuild.captureId,
    })
    .returning();

  return row;
};

/** Binds a building capture to the agent session working on it. */
export const bindSession = async (captureId: string, sessionId: string) => {
  await getDb()
    .update(captureBuild)
    .set({ sessionId, updatedAt: new Date() })
    .where(and(eq(captureBuild.captureId, captureId), eq(captureBuild.status, "building")));
};

/**
 * Captures the UICapsule agent started building for one account since `since`. A start that failed
 * before a session existed costs nothing, so it is not counted.
 */
export const countAgentBuildsSince = async (userId: string, since: Date) => {
  const [row] = await getDb()
    .select({ builds: count() })
    .from(captureBuild)
    .innerJoin(capture, eq(capture.id, captureBuild.captureId))
    .where(
      and(
        eq(capture.userId, userId),
        eq(captureBuild.builder, "agent"),
        gte(captureBuild.createdAt, since),
        or(ne(captureBuild.status, "failed"), isNotNull(captureBuild.sessionId)),
      ),
    );

  return row?.builds ?? 0;
};

/** The Blob prefix of every capture that still exists. */
export const listCaptureKeys = async () => {
  const rows = await getDb().select({ id: capture.id, userId: capture.userId }).from(capture);

  return new Set(rows.map((row) => captureKey(row.userId, row.id)));
};
