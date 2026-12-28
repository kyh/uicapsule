import "server-only";
import { ORPCError } from "@orpc/server";

import { clientAddress, spendHourlyAllowance } from "../hourly-allowance.ts";
import type { AllowanceBucket } from "../hourly-allowance.ts";

/**
 * Counts one anonymous reference write against the caller's hourly allowance; throws once it is
 * spent. A request filed (`reference`) and a save's uploads (`upload`) are counted apart.
 */
export const spendAnonymousWrite = async (
  headers: Headers,
  perHour: number,
  bucket: Extract<AllowanceBucket, "reference" | "upload"> = "reference",
) => {
  const allowed = await spendHourlyAllowance({
    bucket,
    client: clientAddress(headers),
    perHour,
  });

  if (!allowed) {
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message: "Too many requests from here this hour. Sign in to save references to your account.",
    });
  }
};
