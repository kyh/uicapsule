import "server-only";
import type { Account } from "@repo/contract/user/user-contract";
import { ORPCError } from "@orpc/server";

import type { AccountHolder } from "../account/account-holder.ts";
import { agentBuildsLeft } from "../agent-build/build-quota.ts";
import { findPublisher } from "../reference/component-store.ts";
import { connectedSkills } from "../skill/skill-store.ts";
import { allowsApp, deleteAppGrant, listConnectedApps } from "./account-store.ts";

/** The settings page's view of an account. */
export const getAccount = async (owner: AccountHolder) => {
  const [builds, apps, skills] = await Promise.all([
    agentBuildsLeft(owner.id),
    listConnectedApps(owner.id),
    connectedSkills(owner.id),
  ]);

  return {
    apps: apps.map((app) => ({ ...app, grantedAt: app.grantedAt ?? null })),
    builds,
    skills,
    username: owner.username ?? null,
  } satisfies Account;
};

/** Withdraws an app's access to an account. */
export const revokeApp = async (owner: AccountHolder, clientId: string) => {
  if (!(await deleteAppGrant(owner.id, clientId))) {
    throw new ORPCError("NOT_FOUND", { message: "That app isn't connected to your account" });
  }

  return { clientId };
};

/**
 * The account an app's access token acts for, or undefined once the account is gone or no longer
 * allows the app. Access tokens are stateless, so every signed-in MCP call asks: a revoke is
 * immediate.
 */
export const accountForApp = async (userId: string, clientId: string) =>
  (await allowsApp(userId, clientId)) ? await findPublisher(userId) : undefined;
