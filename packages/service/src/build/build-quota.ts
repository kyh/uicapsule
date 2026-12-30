import "server-only";
import { AGENT_BUILDS_PER_MONTH } from "@repo/contract/reference/reference-schema";
import { ORPCError } from "@orpc/server";

import { failStranded } from "../reference/reference-store.ts";
import { countAgentBuildsSince } from "./build-store.ts";

const OVER_QUOTA = `The UICapsule agent builds ${AGENT_BUILDS_PER_MONTH} references per account a month. Build this one with your own agent over MCP.`;

const startOfMonth = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/** How many builds the UICapsule agent has left for an account this month, and when that resets. */
export const agentBuildsLeft = async (userId: string, now = new Date()) => {
  await failStranded(userId, now.getTime());
  const used = await countAgentBuildsSince(userId, startOfMonth(now));

  return {
    left: Math.max(0, AGENT_BUILDS_PER_MONTH - used),
    perMonth: AGENT_BUILDS_PER_MONTH,
    resetsAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  };
};

/** Refuses an account build before one is made when the month's builds are spent. */
export const requireAgentBuildLeft = async (userId: string, now = new Date()) => {
  if ((await agentBuildsLeft(userId, now)).left === 0) {
    throw new ORPCError("FORBIDDEN", { message: OVER_QUOTA });
  }
};

/**
 * `startAgentBuild`'s `admit` for an account build: refuses a queued build that lands past the
 * month's quota once counted in order with the builds made before it, so two starts at once can't
 * both slip under it.
 */
export const admitAgentBuild =
  (userId: string, now = new Date()) =>
  async (build: { createdAt: Date; id: string }) =>
    (await countAgentBuildsSince(userId, startOfMonth(now), { upTo: build })) >
    AGENT_BUILDS_PER_MONTH
      ? OVER_QUOTA
      : null;
