import "server-only";
import {
  COMPONENT_REQUIRED_FILES,
  componentBuildKey,
} from "@repo/contract/component/component-schema";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import type { DbExecutor } from "../db-executor.ts";
import { savedUpTo } from "../save-order.ts";
import type { Saved } from "../save-order.ts";
import { listPathnames } from "../storage/blob.ts";

/** The paths, relative to the build, of every file already uploaded for one build. */
export const uploadedFiles = async (prefix: string) => {
  const pathnames = await listPathnames(prefix);

  return new Set(pathnames.map((pathname) => pathname.slice(prefix.length + 1)));
};

/** Whether every file the preview shell loads is in the build. */
export const isCompleteBuild = (files: Set<string>) =>
  COMPONENT_REQUIRED_FILES.every((name) => files.has(name));

/**
 * An account's components, or with `upTo` only those created up to and including that one, by
 * `createdAt` then `id`: a new one counted in order with those before it.
 */
export const countComponents = async (
  userId: string,
  { upTo }: { upTo?: Saved } = {},
  db: DbExecutor = getDb(),
) =>
  await db.$count(
    contentComponent,
    and(eq(contentComponent.userId, userId), savedUpTo(contentComponent, upTo)),
  );

export const findOwnComponent = async (userId: string, slug: string) => {
  const [row] = await getDb()
    .select()
    .from(contentComponent)
    .where(and(eq(contentComponent.userId, userId), eq(contentComponent.slug, slug)))
    .limit(1);

  return row;
};

/** Creates the slug's component, private, or points it at a new build and new details. */
export const upsertComponent = async (
  values: {
    build: string;
    referenceId: string | null;
    description: string;
    name: string;
    slug: string;
    tags: string[];
    userId: string;
  },
  db: DbExecutor = getDb(),
) => {
  const [row] = await db
    .insert(contentComponent)
    .values({ ...values, id: crypto.randomUUID() })
    .onConflictDoUpdate({
      set: {
        build: values.build,
        referenceId: sql`coalesce(excluded.reference_id, ${contentComponent.referenceId})`,
        description: values.description,
        name: values.name,
        tags: values.tags,
        updatedAt: new Date(),
      },
      target: [contentComponent.userId, contentComponent.slug],
    })
    .returning();

  if (!row) {
    throw new Error("Upsert returned no row");
  }

  return row;
};

/** Deletes the slug's component; with `builds`, only while it points at one of them. */
export const deleteOwnComponent = async (userId: string, slug: string, builds?: string[]) => {
  const [row] = await getDb()
    .delete(contentComponent)
    .where(
      and(
        eq(contentComponent.userId, userId),
        eq(contentComponent.slug, slug),
        builds === undefined ? undefined : inArray(contentComponent.build, builds),
      ),
    )
    .returning({ slug: contentComponent.slug });

  return row;
};

export type ComponentRecord = typeof contentComponent.$inferSelect;

export const listOwnComponents = async (userId: string) =>
  await getDb()
    .select()
    .from(contentComponent)
    .where(eq(contentComponent.userId, userId))
    .orderBy(desc(contentComponent.updatedAt));

export const setVisibility = async (id: string, visibility: "private" | "public") => {
  await getDb().update(contentComponent).set({ visibility }).where(eq(contentComponent.id, id));
};

/** Public components on one account, newest first. */
export const listPublicComponents = async (handle: string) =>
  await getDb()
    .select({ component: contentComponent })
    .from(contentComponent)
    .innerJoin(user, eq(user.id, contentComponent.userId))
    .where(and(eq(user.username, handle), eq(contentComponent.visibility, "public")))
    .orderBy(desc(contentComponent.updatedAt));

/**
 * What one viewer may find, newest first, with each owner's username: every account's public
 * components, and the viewer's own private ones. Nobody signed in (`viewerId` null) finds only public.
 */
export const listVisibleComponents = async (viewerId: string | null) =>
  await getDb()
    .select({ component: contentComponent, handle: user.username })
    .from(contentComponent)
    .innerJoin(user, eq(user.id, contentComponent.userId))
    .where(
      viewerId === null
        ? eq(contentComponent.visibility, "public")
        : or(eq(contentComponent.visibility, "public"), eq(contentComponent.userId, viewerId)),
    )
    .orderBy(desc(contentComponent.updatedAt));

/** Every account's components with their owner's username, newest first, for the admin. */
export const listAllComponents = async () =>
  await getDb()
    .select({ component: contentComponent, handle: user.username })
    .from(contentComponent)
    .innerJoin(user, eq(user.id, contentComponent.userId))
    .orderBy(desc(contentComponent.updatedAt));

/**
 * The component published at `/u/<handle>/<slug>`, or undefined. `buildKey` is its Blob key
 * prefix; the caller resolves it against the assets store's public URL.
 */
export const findPublishedComponent = async (handle: string, slug: string) => {
  const [row] = await getDb()
    .select({
      build: contentComponent.build,
      description: contentComponent.description,
      id: contentComponent.id,
      name: contentComponent.name,
      tags: contentComponent.tags,
      updatedAt: contentComponent.updatedAt,
      userId: contentComponent.userId,
      visibility: contentComponent.visibility,
    })
    .from(contentComponent)
    .innerJoin(user, eq(user.id, contentComponent.userId))
    .where(and(eq(user.username, handle), eq(contentComponent.slug, slug)))
    .limit(1);

  return row && { ...row, buildKey: componentBuildKey(row.userId, slug, row.build) };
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
