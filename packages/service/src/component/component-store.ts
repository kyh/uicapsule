import "server-only";
import {
  COMPONENT_REQUIRED_FILES,
  componentBuildKey,
} from "@repo/contract/component/component-schema";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { componentSubmission, contentComponent } from "@repo/db/drizzle-schema-component";
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { listPathnames } from "../storage/blob.ts";

/** The paths, relative to the build, of every file already uploaded for one build. */
export const uploadedFiles = async (prefix: string) => {
  const pathnames = await listPathnames(prefix);

  return new Set(pathnames.map((pathname) => pathname.slice(prefix.length + 1)));
};

/** Whether every file the preview shell loads is in the build. */
export const isCompleteBuild = (files: Set<string>) =>
  COMPONENT_REQUIRED_FILES.every((name) => files.has(name));

export const countComponents = async (userId: string) =>
  await getDb().$count(contentComponent, eq(contentComponent.userId, userId));

export const findOwnComponent = async (userId: string, slug: string) => {
  const [row] = await getDb()
    .select()
    .from(contentComponent)
    .where(and(eq(contentComponent.userId, userId), eq(contentComponent.slug, slug)))
    .limit(1);

  return row;
};

/** Creates the slug's component, private, or points it at a new build and new details. */
export const upsertComponent = async (values: {
  build: string;
  captureId: string | null;
  description: string;
  name: string;
  slug: string;
  tags: string[];
  userId: string;
}) => {
  const [row] = await getDb()
    .insert(contentComponent)
    .values({ ...values, id: crypto.randomUUID() })
    .onConflictDoUpdate({
      set: {
        build: values.build,
        captureId: sql`coalesce(excluded.capture_id, ${contentComponent.captureId})`,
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

export const deleteOwnComponent = async (userId: string, slug: string) => {
  const [row] = await getDb()
    .delete(contentComponent)
    .where(and(eq(contentComponent.userId, userId), eq(contentComponent.slug, slug)))
    .returning({ slug: contentComponent.slug });

  return row;
};

const withSubmission = () =>
  getDb()
    .select({ component: contentComponent, submission: componentSubmission })
    .from(contentComponent)
    .leftJoin(componentSubmission, eq(componentSubmission.componentId, contentComponent.id));

export type ComponentRecord = NonNullable<Awaited<ReturnType<typeof findOwnRecord>>>;

export const findOwnRecord = async (userId: string, slug: string) => {
  const [row] = await withSubmission()
    .where(and(eq(contentComponent.userId, userId), eq(contentComponent.slug, slug)))
    .limit(1);

  return row;
};

export const listOwnRecords = async (userId: string) =>
  await withSubmission()
    .where(eq(contentComponent.userId, userId))
    .orderBy(desc(contentComponent.updatedAt));

export const setVisibility = async (id: string, visibility: "private" | "public") => {
  await getDb().update(contentComponent).set({ visibility }).where(eq(contentComponent.id, id));
};

/** Puts a component up for review, again after a rejection; a featured one stays featured. */
export const submitForReview = async (componentId: string) => {
  await getDb()
    .insert(componentSubmission)
    .values({ componentId, status: "on_review" })
    .onConflictDoUpdate({
      set: { feedback: null, reviewedAt: null, status: "on_review", submittedAt: new Date() },
      setWhere: eq(componentSubmission.status, "rejected"),
      target: componentSubmission.componentId,
    });
};

export const withdrawSubmission = async (componentId: string) => {
  await getDb().delete(componentSubmission).where(eq(componentSubmission.componentId, componentId));
};

const submissionQuery = () =>
  getDb()
    .select({ component: contentComponent, handle: user.username, submission: componentSubmission })
    .from(componentSubmission)
    .innerJoin(contentComponent, eq(contentComponent.id, componentSubmission.componentId))
    .innerJoin(user, eq(user.id, contentComponent.userId));

export type SubmissionRecord = Awaited<ReturnType<typeof listSubmissions>>[number];

export const listSubmissions = async (status: "featured" | "on_review" | "rejected") =>
  await submissionQuery()
    .where(eq(componentSubmission.status, status))
    .orderBy(asc(componentSubmission.submittedAt));

export const findSubmission = async (componentId: string) => {
  const [row] = await submissionQuery()
    .where(eq(componentSubmission.componentId, componentId))
    .limit(1);

  return row;
};

export const reviewSubmission = async (
  componentId: string,
  review: { cover: string | null; feedback: string | null; status: "featured" | "rejected" },
) => {
  await getDb()
    .update(componentSubmission)
    .set({ ...review, reviewedAt: new Date() })
    .where(eq(componentSubmission.componentId, componentId));
};

/** Public components on one account, newest first, with whether each is featured. */
export const listPublicComponents = async (handle: string) =>
  await withSubmission()
    .innerJoin(user, eq(user.id, contentComponent.userId))
    .where(and(eq(user.username, handle), eq(contentComponent.visibility, "public")))
    .orderBy(desc(contentComponent.updatedAt));

/** Every featured component, newest first, for the gallery. */
export const listFeaturedComponents = async () =>
  await submissionQuery()
    .where(
      and(eq(componentSubmission.status, "featured"), eq(contentComponent.visibility, "public")),
    )
    .orderBy(desc(componentSubmission.reviewedAt));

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
    .select({ id: user.id, username: user.username })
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

/** The Blob prefix of every build a component serves, plus every build a featured cover points into. */
export const listKeptBuildKeys = async () => {
  const db = getDb();

  const [builds, covers] = await Promise.all([
    db
      .select({
        build: contentComponent.build,
        slug: contentComponent.slug,
        userId: contentComponent.userId,
      })
      .from(contentComponent),
    db
      .select({ cover: componentSubmission.cover })
      .from(componentSubmission)
      .where(isNotNull(componentSubmission.cover)),
  ]);

  return new Set([
    ...builds.map((row) => componentBuildKey(row.userId, row.slug, row.build)),
    ...covers.flatMap(({ cover }) =>
      cover === null ? [] : [cover.split("/").slice(0, 4).join("/")],
    ),
  ]);
};
