import assert from "node:assert/strict";
import { test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { build } from "@repo/db/drizzle-schema-build";
import { reference } from "@repo/db/drizzle-schema-reference";
import { getDb } from "@repo/db/drizzle-client";
import type { BuildStatus } from "@repo/contract/build/build-status";
import type { ReferenceStatus } from "@repo/contract/reference/reference-schema";
import { STALE_AFTER_MS } from "@repo/contract/reference/stale-after";
import { eq } from "drizzle-orm";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { findBuild } from "../build/build-store.ts";
import { failStranded } from "./reference-store.ts";

const NOW = Date.UTC(2026, 11, 16, 12);

const ago = (ms: number) => new Date(NOW - ms);

const saved = async (userId: string, id: string, status: ReferenceStatus, createdAt: Date) => {
  await getDb()
    .insert(reference)
    .values({ createdAt, description: "", files: [], id, links: [], name: id, status, userId });
};

const built = async (
  userId: string,
  id: string,
  status: BuildStatus,
  { createdAt, updatedAt }: { createdAt: Date; updatedAt: Date },
) => {
  await getDb()
    .insert(build)
    .values({
      builder: "agent",
      createdAt,
      id,
      sessionId: status === "queued" ? null : `session-${id}`,
      status,
      target: "account",
      updatedAt,
      userId,
    });
};

const statusOf = async (id: string) => {
  const [row] = await getDb()
    .select({ status: reference.status })
    .from(reference)
    .where(eq(reference.id, id));

  return row?.status;
};

resetDatabaseBeforeEach();

test("failStranded fails an account's stale saves and builds, and leaves the rest", async () => {
  await getDb()
    .insert(user)
    .values([
      { email: "stranded@example.com", id: "user-stranded", name: "Stranded" },
      { email: "other@example.com", id: "user-other", name: "Other" },
    ]);

  const stale = STALE_AFTER_MS.settling + 1000;
  await saved("user-stranded", "settling-stale", "enriching", ago(stale));
  await saved("user-stranded", "settling-fresh", "saved", ago(1000));
  await saved("user-stranded", "ready-old", "ready", ago(stale));
  await saved("user-other", "other-stale", "saved", ago(stale));

  const queuedAgo = ago(STALE_AFTER_MS.queued + 1000);
  const buildingAgo = ago(STALE_AFTER_MS.building + 1000);
  await built("user-stranded", "queued-stale", "queued", {
    createdAt: queuedAgo,
    updatedAt: queuedAgo,
  });
  await built("user-stranded", "building-stale", "building", {
    createdAt: buildingAgo,
    updatedAt: buildingAgo,
  });
  await built("user-stranded", "building-late", "building", {
    createdAt: buildingAgo,
    updatedAt: ago(1000),
  });
  await built("user-other", "other-queued", "queued", {
    createdAt: queuedAgo,
    updatedAt: queuedAgo,
  });

  await failStranded("user-stranded", NOW);

  assert.equal(await statusOf("settling-stale"), "failed");
  assert.equal(await statusOf("settling-fresh"), "saved");
  assert.equal(await statusOf("ready-old"), "ready");
  assert.equal(await statusOf("other-stale"), "saved");

  const queued = await findBuild("queued-stale");
  assert.equal(queued?.status, "failed");
  assert.match(queued?.error ?? "", /did not start/u);
  assert.deepEqual(queued?.updatedAt, new Date(NOW));

  const building = await findBuild("building-stale");
  assert.equal(building?.status, "failed");
  assert.match(building?.error ?? "", /timed out/u);

  const late = await findBuild("building-late");
  assert.equal(
    late?.status,
    "building",
    "a build bound late is judged from when it started building",
  );

  const other = await findBuild("other-queued");
  assert.equal(other?.status, "queued");
});
