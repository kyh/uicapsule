import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import { anonymousWrite } from "@repo/db/drizzle-schema-reference";
import { ORPCError } from "@orpc/server";
import { createHmac } from "node:crypto";
import { lt, sql } from "drizzle-orm";

import { getAuth } from "../auth/auth.ts";

const HOUR_MS = 60 * 60 * 1000;

const clientAddress = (headers: Headers) =>
  headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

/**
 * Counts one anonymous write against the caller's hourly allowance; throws once it is spent. The
 * address is kept only as an HMAC under the auth secret, and every earlier hour's count is dropped
 * on the way, so no address outlives the hour it was counted in.
 */
export const spendAnonymousWrite = async (headers: Headers, perHour: number) => {
  const { secret } = await getAuth().$context;

  const address = createHmac("sha256", `anonymous:${secret}`)
    .update(clientAddress(headers))
    .digest("base64url");

  const windowStart = new Date(Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
  const key = `${address}:${windowStart.getTime()}`;

  await getDb().delete(anonymousWrite).where(lt(anonymousWrite.windowStart, windowStart));

  const [row] = await getDb()
    .insert(anonymousWrite)
    .values({ count: 1, key, windowStart })
    .onConflictDoUpdate({
      set: { count: sql`${anonymousWrite.count} + 1` },
      target: anonymousWrite.key,
    })
    .returning({ count: anonymousWrite.count });

  if ((row?.count ?? 0) > perHour) {
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message: "Too many requests from here this hour. Sign in to save references to your account.",
    });
  }
};
