import "server-only";
import { BUNDLE_REQUIRED_FILES, bundleKey } from "@repo/contract/build/build-schema";
import { buildMachine } from "@repo/contract/build/build-status";
import type { BuildStatus } from "@repo/contract/build/build-status";
import type { Visibility } from "@repo/contract/visibility";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { build, buildReference } from "@repo/db/drizzle-schema-build";
import { reference } from "@repo/db/drizzle-schema-reference";
import { searchEntry } from "@repo/db/drizzle-schema-search";
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { z } from "zod";

import type { DbExecutor } from "../db-executor.ts";
import { savedUpTo } from "../save-order.ts";
import type { Saved } from "../save-order.ts";
import { listPathnames } from "../storage/blob.ts";

export type BuildRow = typeof build.$inferSelect;

/** A build with a slug on its owner's account, and the bundle it serves. */
export type PublishedBuild = BuildRow & { bundle: string; publishedAt: Date; slug: string };

/** Whether a build has a page: a slug, a bundle and a publish date, which are set together. */
export const isPublished = (row: BuildRow): row is PublishedBuild =>
  row.bundle !== null && row.publishedAt !== null && row.slug !== null;

/** The paths, relative to the bundle, of every file already uploaded for it. */
export const uploadedFiles = async (prefix: string) => {
  const pathnames = await listPathnames(prefix);

  return new Set(pathnames.map((pathname) => pathname.slice(prefix.length + 1)));
};

/** Whether every file the preview shell loads is in the bundle. */
export const isCompleteBundle = (files: Set<string>) =>
  BUNDLE_REQUIRED_FILES.every((name) => files.has(name));

/**
 * An account's published builds, or with `upTo` only those published up to and including that one,
 * by `publishedAt` then `id`: a new one counted in order with those before it.
 */
export const countPublishedBuilds = async (
  userId: string,
  { upTo }: { upTo?: PublishedBuild } = {},
  db: DbExecutor = getDb(),
) =>
  await db.$count(
    build,
    and(
      eq(build.userId, userId),
      isNotNull(build.slug),
      savedUpTo(
        { createdAt: build.publishedAt, id: build.id },
        upTo && { createdAt: upTo.publishedAt, id: upTo.id },
      ),
    ),
  );

export const findOwnBuild = async (userId: string, slug: string, db: DbExecutor = getDb()) => {
  const [row] = await db
    .select()
    .from(build)
    .where(and(eq(build.userId, userId), eq(build.slug, slug)))
    .limit(1);

  return row && isPublished(row) ? row : undefined;
};

interface Publication {
  bundle: string;
  description: string;
  name: string;
  slug: string;
  tags: string[];
}

/** Publishes the slug's build, private, or points it at a new bundle and new details. */
export const upsertBuild = async (
  values: Publication & { userId: string },
  db: DbExecutor = getDb(),
) => {
  const { bundle, description, name, tags } = values;

  const [row] = await db
    .insert(build)
    .values({
      ...values,
      builder: "owner",
      id: crypto.randomUUID(),
      publishedAt: new Date(),
      status: "ready",
    })
    .onConflictDoUpdate({
      set: { bundle, description, name, tags, updatedAt: new Date() },
      target: [build.userId, build.slug],
    })
    .returning();

  if (!row || !isPublished(row)) {
    throw new Error("Upsert returned no published row");
  }

  return row;
};

/** Links a build to references it was made from, keeping those it already has. */
export const linkReferences = async (
  buildId: string,
  referenceIds: string[],
  db: DbExecutor = getDb(),
) => {
  if (referenceIds.length > 0) {
    await db
      .insert(buildReference)
      .values(referenceIds.map((referenceId) => ({ buildId, referenceId })))
      .onConflictDoNothing();
  }
};

/** The ids of the references a build was made from. */
export const findBuildReferenceIds = async (buildId: string) => {
  const rows = await getDb()
    .select({ id: buildReference.referenceId })
    .from(buildReference)
    .where(eq(buildReference.buildId, buildId));

  return rows.map((row) => row.id);
};

/**
 * Takes the slug's build down; with `bundles`, only while it serves one of them. One the owner's
 * agent made is deleted; one the UICapsule agent made keeps its row, since it counts against the
 * month's quota, but loses everything that was published.
 */
export const unpublishOwnBuild = async (userId: string, slug: string, bundles?: string[]) => {
  const serving = and(
    eq(build.userId, userId),
    eq(build.slug, slug),
    bundles === undefined ? undefined : inArray(build.bundle, bundles),
  );

  return await getDb().transaction(async (tx) => {
    const [kept] = await tx
      .update(build)
      .set({
        bundle: null,
        description: "",
        name: "",
        publishedAt: null,
        slug: null,
        tags: [],
        visibility: "private",
      })
      .where(and(serving, eq(build.builder, "agent")))
      .returning({ id: build.id });

    if (kept) {
      await tx.delete(searchEntry).where(eq(searchEntry.buildId, kept.id));

      return kept;
    }

    const [deleted] = await tx.delete(build).where(serving).returning({ id: build.id });

    return deleted;
  });
};

const withReferences = async <T extends { build: BuildRow }>(
  rows: T[],
  viewerId: string | null,
) => {
  const published = rows.flatMap((row) =>
    isPublished(row.build) ? [{ ...row, build: row.build }] : [],
  );

  const links =
    published.length === 0
      ? []
      : await getDb()
          .select({
            buildId: buildReference.buildId,
            id: reference.id,
            name: reference.name,
          })
          .from(buildReference)
          .innerJoin(reference, eq(reference.id, buildReference.referenceId))
          .where(
            and(
              inArray(
                buildReference.buildId,
                published.map((row) => row.build.id),
              ),
              viewerId === null
                ? eq(reference.visibility, "public")
                : or(eq(reference.visibility, "public"), eq(reference.userId, viewerId)),
            ),
          )
          .orderBy(desc(reference.createdAt));

  return published.map((row) => ({
    ...row,
    references: links
      .filter((link) => link.buildId === row.build.id)
      .map(({ id, name }) => ({ id, name })),
  }));
};

const selectPublished = () =>
  getDb()
    .select({ build, handle: user.username })
    .from(build)
    .innerJoin(user, eq(user.id, build.userId))
    .orderBy(desc(build.updatedAt));

/** An account's published builds, newest first, with every reference each was made from. */
export const listOwnBuilds = async (userId: string) =>
  await withReferences(
    await selectPublished().where(and(eq(build.userId, userId), isNotNull(build.slug))),
    userId,
  );

export const setVisibility = async (id: string, visibility: Visibility) => {
  await getDb().update(build).set({ visibility }).where(eq(build.id, id));
};

/** Public builds on one account, newest first, with the public references each was made from. */
export const listPublicBuilds = async (handle: string) =>
  await withReferences(
    await selectPublished().where(and(eq(user.username, handle), eq(build.visibility, "public"))),
    null,
  );

/**
 * What one viewer may find, newest first, with each owner's username: every account's public
 * builds, and the viewer's own private ones, or with `ids` only those of them. Nobody signed in
 * (`viewerId` null) finds only public.
 */
export const listVisibleBuilds = async (viewerId: string | null, ids?: string[]) =>
  await withReferences(
    await selectPublished().where(
      and(
        isNotNull(build.slug),
        ids === undefined ? undefined : inArray(build.id, ids),
        viewerId === null
          ? eq(build.visibility, "public")
          : or(eq(build.visibility, "public"), eq(build.userId, viewerId)),
      ),
    ),
    viewerId,
  );

/** Every published build there is, as its row alone. */
export const listPublishedRows = async () => {
  const rows = await getDb().select().from(build).where(isNotNull(build.slug));

  return rows.filter(isPublished);
};

/** Every account's published builds with their owner's username, newest first, for the admin. */
export const listAllBuilds = async () =>
  await withReferences(await selectPublished().where(isNotNull(build.slug)), null);

/**
 * The build published at `/u/<handle>/<slug>`, or undefined, with the references `viewerId` may see.
 * `bundleKey` is its Blob key prefix; the caller resolves it against the assets store's public URL.
 */
export const findPublishedBuild = async (
  handle: string,
  slug: string,
  viewerId: string | null = null,
) => {
  const [found] = await withReferences(
    await selectPublished()
      .where(and(eq(user.username, handle), eq(build.slug, slug)))
      .limit(1),
    viewerId,
  );

  return (
    found && {
      ...found.build,
      bundleKey: bundleKey(found.build.userId, slug, found.build.bundle),
      references: found.references,
    }
  );
};

/**
 * Starts a build of `referenceIds`, queued for the UICapsule agent. The row and its links go in as one
 * batch, not a transaction held open across calls, so builds started at once don't wait on a lock.
 */
export const insertBuild = async ({
  referenceIds,
  ...values
}: Pick<BuildRow, "builder" | "status" | "target" | "userId"> & { referenceIds: string[] }) => {
  const db = getDb();
  const id = crypto.randomUUID();

  const inserted = db
    .insert(build)
    .values({ ...values, id })
    .returning();

  const links = referenceIds.map((referenceId) => ({ buildId: id, referenceId }));

  const [[row]] = await (links.length > 0
    ? db.batch([inserted, db.insert(buildReference).values(links)])
    : db.batch([inserted]));

  if (!row) {
    throw new Error("The build was not saved");
  }

  return row;
};

/**
 * Moves a build to `status`, only from a status it may come from (`buildMachine`), with what
 * the move records. Returns the build, or nothing when it was not in a status that may move there.
 */
export const moveBuild = async (
  id: string,
  status: BuildStatus,
  values: Partial<
    Publication & Pick<BuildRow, "error" | "publishedAt" | "pullRequestUrl" | "sessionId">
  > = {},
  db: DbExecutor = getDb(),
) => {
  const [row] = await db
    .update(build)
    .set({ ...values, status, updatedAt: new Date() })
    .where(and(eq(build.id, id), inArray(build.status, buildMachine.before(status))))
    .returning();

  return row;
};

/** Removes a build that was never admitted, so it leaves no trace on its reference. */
export const deleteBuild = async (id: string) => {
  await getDb().delete(build).where(eq(build.id, id));
};

/** One build by its id. */
export const findBuild = async (id: string, db: DbExecutor = getDb()) => {
  const [row] = await db.select().from(build).where(eq(build.id, id)).limit(1);

  return row;
};

/** The build an agent session is bound to, if it is bound to one: a session binds one build at most. */
export const findBuildBySession = async (sessionId: string) => {
  const [row] = await getDb().select().from(build).where(eq(build.sessionId, sessionId)).limit(1);

  return row;
};

/**
 * Builds the UICapsule agent started into one account since `since`, its builds of deleted references
 * and those taken down included: every build that got a session (a timed-out one too, since its sandbox ran), and every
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
    .from(build)
    .where(
      and(
        eq(build.userId, userId),
        eq(build.builder, "agent"),
        eq(build.target, "account"),
        gte(build.createdAt, since),
        savedUpTo(build, upTo),
        or(isNotNull(build.sessionId), eq(build.status, "queued")),
      ),
    );

  return row?.builds ?? 0;
};

/** The account an MCP access token's subject names, or undefined. */
export const findPublisher = async (userId: string) => {
  const [row] = await getDb()
    .select({ id: user.id, role: user.role, username: user.username })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  return row;
};

const uniqueViolation = z.object({
  cause: z.object({ extendedCode: z.literal("SQLITE_CONSTRAINT_UNIQUE") }),
});

const setUsernameOnce = async (userId: string, username: string) => {
  try {
    return await getDb()
      .update(user)
      .set({ username })
      .where(and(eq(user.id, userId), isNull(user.username)))
      .returning({ username: user.username });
  } catch (error) {
    if (uniqueViolation.safeParse(error).success) {
      return [];
    }

    throw error;
  }
};

/**
 * Gives an account without a username this one, and returns the username the account ends up
 * with: this one, or the one it already had, since a username is set once and then names every
 * URL the account publishes. Undefined when another account holds the name. The unique column
 * decides, so two claims racing for one name get one winner and one undefined.
 */
export const claimUsername = async (userId: string, username: string) => {
  const claimed = await setUsernameOnce(userId, username);

  if (claimed.length > 0) {
    return username;
  }

  const [account] = await getDb()
    .select({ username: user.username })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  return account?.username ?? undefined;
};
