import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import { anonymousWrite } from "@repo/db/drizzle-schema-reference";
import { createHmac } from "node:crypto";
import { lt, sql } from "drizzle-orm";

import { getAuth } from "./auth/auth.ts";
import { clientAddressOf } from "./auth/client-ip.ts";
import { env } from "./env.ts";

const HOUR_MS = 60 * 60 * 1000;

/** What an allowance counts: requests a visitor files, problems an agent reports, saves a visitor starts uploading, and paid searches. */
export type AllowanceBucket = "reference" | "report" | "search" | "upload";

/** The caller's address, by the rule better-auth's rate limits use (`clientAddressOf`). */
export const clientAddress = (headers: Headers) => clientAddressOf(env, headers);

/**
 * Counts one use of `bucket` against the client's hourly allowance and says whether it was within
 * it. The client is kept only as an HMAC under the auth secret, and every earlier hour's counts are
 * dropped by the first use counted in a later hour, so no address outlives the hour it was counted
 * in, and the sweep runs once per client, bucket and hour rather than on every use.
 */
export const spendHourlyAllowance = async ({
  bucket,
  client,
  perHour,
}: {
  bucket: AllowanceBucket;
  client: string;
  perHour: number;
}) => {
  const { secret } = await getAuth().$context;

  const id = createHmac("sha256", `anonymous:${secret}`).update(client).digest("base64url");
  const windowStart = new Date(Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
  const key = `${bucket}:${id}:${windowStart.getTime()}`;

  const [row] = await getDb()
    .insert(anonymousWrite)
    .values({ count: 1, key, windowStart })
    .onConflictDoUpdate({
      set: { count: sql`${anonymousWrite.count} + 1` },
      target: anonymousWrite.key,
    })
    .returning({ count: anonymousWrite.count });

  const count = row?.count ?? 0;

  if (count === 1) {
    await getDb().delete(anonymousWrite).where(lt(anonymousWrite.windowStart, windowStart));
  }

  return count <= perHour;
};
