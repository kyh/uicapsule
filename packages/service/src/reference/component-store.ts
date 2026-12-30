import "server-only";
import { BUNDLE_REQUIRED_FILES, bundleKey } from "@repo/contract/reference/component-schema";
import type { Visibility } from "@repo/contract/visibility";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { componentCapture, reference } from "@repo/db/drizzle-schema-reference";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";

import type { DbExecutor } from "../db-executor.ts";
import { savedUpTo } from "../save-order.ts";
import { listPathnames } from "../storage/blob.ts";

type ReferenceRow = typeof reference.$inferSelect;

/** A component an account published: a reference of kind `component`, with its slug and its bundle. */
export type ComponentRow = ReferenceRow & { bundle: string; slug: string };

const isComponent = (row: ReferenceRow): row is ComponentRow =>
  row.kind === "component" && row.bundle !== null && row.slug !== null;

const visibleTo = (viewerId: string | null) =>
  viewerId === null
    ? eq(reference.visibility, "public")
    : or(eq(reference.visibility, "public"), eq(reference.userId, viewerId));

const ownedBy = (userId: string) =>
  and(eq(reference.kind, "component"), eq(reference.userId, userId));

/** The paths, relative to the bundle, of every file already uploaded for it. */
export const uploadedFiles = async (prefix: string) => {
  const pathnames = await listPathnames(prefix);

  return new Set(pathnames.map((pathname) => pathname.slice(prefix.length + 1)));
};

/** Whether every file the preview shell loads is in the bundle. */
export const isCompleteBundle = (files: Set<string>) =>
  BUNDLE_REQUIRED_FILES.every((name) => files.has(name));

/**
 * An account's components, or with `upTo` only those first published up to and including that one: a new
 * one counted in order with those before it.
 */
export const countOwnComponents = async (
  userId: string,
  { upTo }: { upTo?: ComponentRow } = {},
  db: DbExecutor = getDb(),
) => await db.$count(reference, and(ownedBy(userId), savedUpTo(reference, upTo)));

export const findOwnComponent = async (userId: string, slug: string, db: DbExecutor = getDb()) => {
  const [row] = await db
    .select()
    .from(reference)
    .where(and(ownedBy(userId), eq(reference.slug, slug)))
    .limit(1);

  return row && isComponent(row) ? row : undefined;
};

interface Publication {
  bundle: string;
  description: string;
  name: string;
  slug: string;
  tags: string[];
}

/** Publishes the slug's component, private, or points it at a new bundle and new details. */
export const upsertComponent = async (
  values: Publication & { userId: string },
  db: DbExecutor = getDb(),
) => {
  const { bundle, description, name, tags } = values;

  const [row] = await db
    .insert(reference)
    .values({ ...values, files: [], id: crypto.randomUUID(), kind: "component", links: [] })
    .onConflictDoUpdate({
      set: { bundle, description, name, tags, updatedAt: new Date() },
      target: [reference.userId, reference.slug],
    })
    .returning();

  if (!row || !isComponent(row)) {
    throw new Error("Upsert returned no published component");
  }

  return row;
};

/** Links a component to captures it was made from, keeping those it already has. */
export const linkCaptures = async (
  componentId: string,
  captureIds: string[],
  db: DbExecutor = getDb(),
) => {
  if (captureIds.length > 0) {
    await db
      .insert(componentCapture)
      .values(captureIds.map((captureId) => ({ captureId, componentId })))
      .onConflictDoNothing();
  }
};

/** Deletes the slug's component; with `bundles`, only while it serves one of them. */
export const deleteOwnComponent = async (userId: string, slug: string, bundles?: string[]) => {
  const [row] = await getDb()
    .delete(reference)
    .where(
      and(
        ownedBy(userId),
        eq(reference.slug, slug),
        bundles === undefined ? undefined : inArray(reference.bundle, bundles),
      ),
    )
    .returning({ id: reference.id });

  return row;
};

const withCaptures = async (
  rows: { component: ReferenceRow; handle: string | null }[],
  viewerId: string | null,
) => {
  const components = rows.flatMap(({ component, handle }) =>
    isComponent(component) ? [{ component, handle }] : [],
  );

  const links =
    components.length === 0
      ? []
      : await getDb()
          .select({
            componentId: componentCapture.componentId,
            id: reference.id,
            name: reference.name,
          })
          .from(componentCapture)
          .innerJoin(reference, eq(reference.id, componentCapture.captureId))
          .where(
            and(
              inArray(
                componentCapture.componentId,
                components.map((row) => row.component.id),
              ),
              visibleTo(viewerId),
            ),
          )
          .orderBy(desc(reference.createdAt));

  return components.map((row) => ({
    ...row,
    references: links
      .filter((link) => link.componentId === row.component.id)
      .map(({ id, name }) => ({ id, name })),
  }));
};

const selectComponents = (...where: Parameters<typeof and>) =>
  getDb()
    .select({ component: reference, handle: user.username })
    .from(reference)
    .innerJoin(user, eq(user.id, reference.userId))
    .where(and(eq(reference.kind, "component"), ...where))
    .orderBy(desc(reference.updatedAt));

/** An account's components, newest first, with every capture each was made from. */
export const listOwnComponents = async (userId: string) =>
  await withCaptures(await selectComponents(eq(reference.userId, userId)), userId);

export const setVisibility = async (id: string, visibility: Visibility) => {
  await getDb().update(reference).set({ visibility }).where(eq(reference.id, id));
};

/** Public components on one account, newest first, with the public captures each was made from. */
export const listPublicComponents = async (handle: string) =>
  await withCaptures(
    await selectComponents(eq(user.username, handle), eq(reference.visibility, "public")),
    null,
  );

/**
 * What one viewer may find, newest first, with each owner's username: every account's public
 * components, and the viewer's own private ones, or with `ids` only those of them. Nobody signed in
 * (`viewerId` null) finds only public.
 */
export const listVisibleComponents = async (viewerId: string | null, ids?: string[]) =>
  await withCaptures(
    await selectComponents(
      ids === undefined ? undefined : inArray(reference.id, ids),
      visibleTo(viewerId),
    ),
    viewerId,
  );

/** Every account's components with their owner's username, newest first, for the admin. */
export const listAllComponents = async () => await withCaptures(await selectComponents(), null);

/**
 * The component published at `/u/<handle>/<slug>`, or undefined, with the captures `viewerId` may see.
 * `bundleKey` is its Blob key prefix; the caller resolves it against the assets store's public URL.
 */
export const findPublishedComponent = async (
  handle: string,
  slug: string,
  viewerId: string | null = null,
) => {
  const [found] = await withCaptures(
    await selectComponents(eq(user.username, handle), eq(reference.slug, slug)).limit(1),
    viewerId,
  );

  return (
    found && {
      ...found.component,
      bundleKey: bundleKey(found.component.userId, slug, found.component.bundle),
      references: found.references,
    }
  );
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
