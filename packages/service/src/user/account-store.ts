import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import {
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
  user,
} from "@repo/db/drizzle-schema-auth";
import { and, desc, eq } from "drizzle-orm";

/** Whether an account still exists. */
export const accountExists = async (userId: string) =>
  (await getDb().$count(user, eq(user.id, userId))) > 0;

/** The apps an account allowed to act for it, newest grant first. */
export const listConnectedApps = async (userId: string) =>
  await getDb()
    .select({
      clientId: oauthConsent.clientId,
      grantedAt: oauthConsent.createdAt,
      icon: oauthClient.icon,
      name: oauthClient.name,
      scopes: oauthConsent.scopes,
      uri: oauthClient.uri,
    })
    .from(oauthConsent)
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
    .where(eq(oauthConsent.userId, userId))
    .orderBy(desc(oauthConsent.createdAt));

/** Whether an account still allows an app: every signed-in MCP call checks it, so a revoke is immediate. */
export const allowsApp = async (userId: string, clientId: string) =>
  (await getDb().$count(
    oauthConsent,
    and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId)),
  )) > 0;

/** Deletes an app's consent and every token it holds for an account. Returns whether it had one. */
export const deleteAppGrant = async (userId: string, clientId: string) => {
  const db = getDb();

  const [consents] = await db.batch([
    db
      .delete(oauthConsent)
      .where(and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId)))
      .returning({ id: oauthConsent.id }),
    db
      .delete(oauthRefreshToken)
      .where(and(eq(oauthRefreshToken.userId, userId), eq(oauthRefreshToken.clientId, clientId))),
    db
      .delete(oauthAccessToken)
      .where(and(eq(oauthAccessToken.userId, userId), eq(oauthAccessToken.clientId, clientId))),
  ]);

  return consents.length > 0;
};
