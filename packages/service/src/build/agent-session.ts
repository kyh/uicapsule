import "server-only";
import { getVercelOidcToken } from "@vercel/oidc";
import { z } from "zod";

import { canonicalOrigin } from "../auth/auth.ts";
import { env } from "../env.ts";

const START_TIMEOUT_MS = 20_000;

const createdSchema = z.object({ ok: z.literal(true), sessionId: z.string().min(1) });

/**
 * Starts a UICapsule agent session on this deployment's eve API and returns its id. On Vercel the
 * call carries the deployment's OIDC token, which the eve channel's `vercelOidc()` admits as a
 * service caller; in development its `localDev()` admits a loopback call without one.
 */
export const startAgentSession = async (message: string) => {
  const headers = new Headers({ "content-type": "application/json" });

  if (env.VERCEL === "1") {
    headers.set("authorization", `Bearer ${await getVercelOidcToken()}`);
  }

  const response = await fetch(new URL("/eve/v1/session", canonicalOrigin()), {
    body: JSON.stringify({ message }),
    headers,
    method: "POST",
    signal: AbortSignal.timeout(START_TIMEOUT_MS),
  });

  const body: unknown = await response.json().catch(() => null);
  const created = createdSchema.safeParse(body);

  if (!response.ok || !created.success) {
    throw new Error(`The agent did not start (${response.status}): ${JSON.stringify(body)}`);
  }

  return created.data.sessionId;
};
