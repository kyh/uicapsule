import "server-only";
import { getVercelOidcToken } from "@vercel/oidc";
import { z } from "zod";

import { canonicalOrigin } from "../auth/auth.ts";
import { env } from "../env.ts";

const START_TIMEOUT_MS = 20_000;

const createdSchema = z.object({ ok: z.literal(true), sessionId: z.string().min(1) });

/**
 * Headers for a call to this deployment's eve API as a service: on Vercel the deployment's OIDC
 * token, which the eve channel's `vercelOidc()` admits; in development none, since `localDev()`
 * admits a loopback call.
 */
const agentHeaders = async (init?: Record<string, string>) => {
  const headers = new Headers(init);

  if (env.VERCEL === "1") {
    headers.set("authorization", `Bearer ${await getVercelOidcToken()}`);
  }

  return headers;
};

/** Starts a UICapsule agent session on this deployment's eve API and returns its id. */
export const startAgentSession = async (message: string) => {
  const headers = await agentHeaders({ "content-type": "application/json" });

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

/**
 * Opens an agent session's stored event stream on this deployment's eve API: NDJSON from line
 * `startIndex`, followed live until eve ends the read's lease, when the reader reconnects from its
 * cursor. `search` carries eve's stream parameters through unchanged.
 */
export const openAgentStream = async (
  sessionId: string,
  search: URLSearchParams,
  signal: AbortSignal,
) => {
  const url = new URL(`/eve/v1/session/${encodeURIComponent(sessionId)}/stream`, canonicalOrigin());
  url.search = search.toString();

  return await fetch(url, { headers: await agentHeaders(), signal });
};
