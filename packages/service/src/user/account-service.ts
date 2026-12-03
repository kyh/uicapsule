import "server-only";
import type { Account } from "@repo/contract/user/user-contract";
import { ORPCError } from "@orpc/server";

import { agentBuildsLeft } from "../capture/capture-service.ts";
import { deleteAppGrant, listConnectedApps } from "./account-store.ts";

interface AccountUser {
  id: string;
  username?: string | null | undefined;
}

/** The settings page's view of an account. */
export const getAccount = async (owner: AccountUser) => {
  const [builds, apps] = await Promise.all([
    agentBuildsLeft(owner.id),
    listConnectedApps(owner.id),
  ]);

  return {
    apps: apps.map((app) => ({ ...app, grantedAt: app.grantedAt ?? null })),
    builds,
    username: owner.username ?? null,
  } satisfies Account;
};

/** Withdraws an app's access to an account. */
export const revokeApp = async (owner: AccountUser, clientId: string) => {
  if (!(await deleteAppGrant(owner.id, clientId))) {
    throw new ORPCError("NOT_FOUND", { message: "That app isn't connected to your account" });
  }

  return { clientId };
};
