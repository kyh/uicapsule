import "server-only";
import type { SkillSourceId } from "@repo/contract/user/skill-source-schema";
import { skillSourceSchema } from "@repo/contract/user/skill-source-schema";
import { getDb } from "@repo/db/drizzle-client";
import { skillToken } from "@repo/db/drizzle-schema-skill";
import { and, eq } from "drizzle-orm";

import { getAuth } from "../auth/auth.ts";
import { openToken, sealToken } from "./sealed-token.ts";

const ownerOf = (userId: string, source: string) => `${userId}:${source}`;

const authSecret = async () => {
  const { secret } = await getAuth().$context;

  return secret;
};

const rowsOf = async (userId: string) => {
  const rows = await getDb()
    .select()
    .from(skillToken)
    .where(eq(skillToken.userId, userId))
    .orderBy(skillToken.connectedAt);

  return rows.flatMap((row) => {
    const source = skillSourceSchema.safeParse(row.source);

    return source.success ? [{ ...row, source: source.data }] : [];
  });
};

/** The makers an account gave a token for, never the tokens. */
export const connectedSkills = async (userId: string) => {
  const rows = await rowsOf(userId);

  return rows.map(({ connectedAt, source }) => ({ connectedAt, source }));
};

/** The tokens an account keeps, opened. One sealed under an earlier auth secret is left out. */
export const skillTokens = async (userId: string) => {
  const rows = await rowsOf(userId);

  if (rows.length === 0) {
    return [];
  }

  const secret = await authSecret();

  return rows.flatMap(({ sealedToken, source }) => {
    const token = openToken(sealedToken, ownerOf(userId, source), secret);

    return token === null ? [] : [{ source, token }];
  });
};

/** Keeps a maker's token for an account, sealed, in place of the one it had. */
export const keepSkillToken = async (userId: string, source: SkillSourceId, token: string) => {
  const sealedToken = sealToken(token, ownerOf(userId, source), await authSecret());
  const connectedAt = new Date();

  await getDb()
    .insert(skillToken)
    .values({ connectedAt, sealedToken, source, userId })
    .onConflictDoUpdate({
      set: { connectedAt, sealedToken },
      target: [skillToken.userId, skillToken.source],
    });
};

/** Deletes a maker's token. Returns whether the account had one. */
export const deleteSkillToken = async (userId: string, source: SkillSourceId) => {
  const deleted = await getDb()
    .delete(skillToken)
    .where(and(eq(skillToken.userId, userId), eq(skillToken.source, source)))
    .returning({ source: skillToken.source });

  return deleted.length > 0;
};
