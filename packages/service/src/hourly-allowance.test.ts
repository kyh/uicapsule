import assert from "node:assert/strict";
import { test } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { anonymousWrite } from "@repo/db/drizzle-schema-reference";

import { clientAddress, spendHourlyAllowance } from "./hourly-allowance.ts";
import { resetDatabaseBeforeEach } from "./test-support/db-suite.test-utils.ts";

resetDatabaseBeforeEach();

const spend = async (bucket: "reference" | "search", client: string) =>
  await spendHourlyAllowance({ bucket, client, perHour: 2 });

test("an allowance runs out per client and bucket, and stores no address", async () => {
  assert.equal(await spend("search", "203.0.113.7"), true);
  assert.equal(await spend("search", "203.0.113.7"), true);
  assert.equal(await spend("search", "203.0.113.7"), false);

  assert.equal(await spend("reference", "203.0.113.7"), true);
  assert.equal(await spend("search", "198.51.100.1"), true);

  const keys = await getDb().select({ key: anonymousWrite.key }).from(anonymousWrite);
  assert.equal(keys.length, 3);
  assert.ok(keys.every(({ key }) => !key.includes("203.0.113.7") && !key.includes("198.51")));
});

test("the first use counted in a new hour drops every earlier hour's counts", async () => {
  const earlier = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 - 3_600_000);
  await getDb()
    .insert(anonymousWrite)
    .values({ count: 5, key: `search:old:${earlier.getTime()}`, windowStart: earlier });

  assert.equal(await spend("search", "203.0.113.7"), true);

  const keys = await getDb().select({ key: anonymousWrite.key }).from(anonymousWrite);
  assert.equal(keys.length, 1);
  assert.ok(keys.every(({ key }) => !key.includes(String(earlier.getTime()))));
});

test("the client is the address better-auth's rate limits trust, never a header anyone can set", () => {
  assert.equal(clientAddress(new Headers({ "x-forwarded-for": "198.51.100.1" })), "198.51.100.1");
  assert.notEqual(
    clientAddress(new Headers({ "x-forwarded-for": "203.0.113.7, 198.51.100.1" })),
    "203.0.113.7",
  );
  assert.notEqual(clientAddress(new Headers({ "x-real-ip": "203.0.113.7" })), "203.0.113.7");
});
