import "server-only";
import { ORPCError } from "@orpc/server";

import { clientAddress, spendHourlyAllowance } from "../hourly-allowance.ts";

/** Counts one anonymous reference write against the caller's hourly allowance; throws once it is spent. */
export const spendAnonymousWrite = async (headers: Headers, perHour: number) => {
  const allowed = await spendHourlyAllowance({
    bucket: "reference",
    client: clientAddress(headers),
    perHour,
  });

  if (!allowed) {
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message: "Too many requests from here this hour. Sign in to save references to your account.",
    });
  }
};
