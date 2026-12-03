import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import { idea, ideaBuild } from "@repo/db/drizzle-schema-idea";
import { contentComponent } from "@repo/db/drizzle-schema-component";
import { and, count, desc, eq, gte, isNotNull, ne, or } from "drizzle-orm";

const withBuild = () =>
  getDb()
    .select({
      build: ideaBuild,
      idea,
      component: { name: contentComponent.name, slug: contentComponent.slug },
    })
    .from(idea)
    .leftJoin(ideaBuild, eq(ideaBuild.ideaId, idea.id))
    .leftJoin(contentComponent, eq(contentComponent.id, ideaBuild.componentId));

export const countOwnIdeas = async (userId: string) =>
  await getDb().$count(idea, eq(idea.userId, userId));

export const insertIdea = async (values: typeof idea.$inferInsert) => {
  const [row] = await getDb().insert(idea).values(values).onConflictDoNothing().returning();

  return row;
};

export const findIdea = async (id: string) => {
  const [row] = await withBuild().where(eq(idea.id, id)).limit(1);

  return row;
};

export type IdeaRecord = NonNullable<Awaited<ReturnType<typeof findIdea>>>;

export const findOwnIdea = async (userId: string, id: string) => {
  const [row] = await withBuild()
    .where(and(eq(idea.userId, userId), eq(idea.id, id)))
    .limit(1);

  return row;
};

export const listOwnIdeas = async (userId: string) =>
  await withBuild().where(eq(idea.userId, userId)).orderBy(desc(idea.createdAt));

export const deleteOwnIdea = async (userId: string, id: string) => {
  const [row] = await getDb()
    .delete(idea)
    .where(and(eq(idea.userId, userId), eq(idea.id, id)))
    .returning({ id: idea.id });

  return row;
};

/** Sets an idea's build, creating it on the first change. */
export const saveBuild = async (
  values: Pick<typeof ideaBuild.$inferInsert, "builder" | "ideaId" | "status" | "target"> &
    Partial<typeof ideaBuild.$inferInsert>,
) => {
  const [row] = await getDb()
    .insert(ideaBuild)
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
      target: ideaBuild.ideaId,
    })
    .returning();

  return row;
};

/** The build an agent session is bound to, if it is bound to one. */
export const findBuildBySession = async (sessionId: string) => {
  const [row] = await getDb()
    .select()
    .from(ideaBuild)
    .where(eq(ideaBuild.sessionId, sessionId))
    .limit(1);

  return row;
};

/** Binds a building idea to the agent session working on it. */
export const bindSession = async (ideaId: string, sessionId: string) => {
  await getDb()
    .update(ideaBuild)
    .set({ sessionId, updatedAt: new Date() })
    .where(and(eq(ideaBuild.ideaId, ideaId), eq(ideaBuild.status, "building")));
};

/**
 * Ideas the UICapsule agent started building into one account since `since`. A start that failed
 * before a session existed costs nothing, and an admin's builds into the repo are not the account's,
 * so neither is counted.
 */
export const countAgentBuildsSince = async (userId: string, since: Date) => {
  const [row] = await getDb()
    .select({ builds: count() })
    .from(ideaBuild)
    .innerJoin(idea, eq(idea.id, ideaBuild.ideaId))
    .where(
      and(
        eq(idea.userId, userId),
        eq(ideaBuild.builder, "agent"),
        eq(ideaBuild.target, "account"),
        gte(ideaBuild.createdAt, since),
        or(ne(ideaBuild.status, "failed"), isNotNull(ideaBuild.sessionId)),
      ),
    );

  return row?.builds ?? 0;
};
