import assert from "node:assert/strict";
import { test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { referenceBuild } from "@repo/db/drizzle-schema-reference";
import { getDb } from "@repo/db/drizzle-client";
import { AGENT_BUILDS_PER_MONTH } from "@repo/contract/reference/reference-schema";
import { eq } from "drizzle-orm";

import { insertBuild } from "../reference/reference-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { admitAgentBuild, agentBuildsLeft, requireAgentBuildLeft } from "./build-quota.ts";

const USER = "user-quota";

const queue = async () =>
  await insertBuild({
    builder: "agent",
    referenceId: null,
    status: "queued",
    target: "account",
    userId: USER,
  });

resetDatabaseBeforeEach();

test("racing account builds are admitted in order: only those past the month's quota are refused", async () => {
  await getDb().insert(user).values({ email: "quota@example.com", id: USER, name: "Quota" });

  const racers = await Promise.all(
    Array.from({ length: AGENT_BUILDS_PER_MONTH + 2 }, async () => await queue()),
  );
  const admit = admitAgentBuild(USER);
  const verdicts = await Promise.all(racers.map(async (build) => await admit(build)));

  assert.equal(verdicts.filter((verdict) => verdict === null).length, AGENT_BUILDS_PER_MONTH);
  assert.equal(verdicts.filter((verdict) => verdict !== null).length, 2);
});

test("builds left count this month's only, and reset on the first of the next", async () => {
  await getDb().insert(user).values({ email: "quota@example.com", id: USER, name: "Quota" });
  const now = new Date();
  const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15));

  const old = await queue();
  await getDb()
    .update(referenceBuild)
    .set({ createdAt: lastMonth, sessionId: "session-old", status: "failed", updatedAt: lastMonth })
    .where(eq(referenceBuild.id, old.id));
  await queue();

  const left = await agentBuildsLeft(USER, now);

  assert.equal(left.left, AGENT_BUILDS_PER_MONTH - 1);
  assert.equal(left.perMonth, AGENT_BUILDS_PER_MONTH);
  assert.deepEqual(
    left.resetsAt,
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  );

  await Promise.all(Array.from({ length: AGENT_BUILDS_PER_MONTH - 1 }, async () => await queue()));
  await assert.rejects(requireAgentBuildLeft(USER, now), { code: "FORBIDDEN" });
});
