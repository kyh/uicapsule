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

const postSession = async (path: string, body?: unknown) => {
  const headers = await agentHeaders(
    body === undefined ? undefined : { "content-type": "application/json" },
  );

  const response = await fetch(new URL(path, canonicalOrigin()), {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers,
    method: "POST",
    signal: AbortSignal.timeout(START_TIMEOUT_MS),
  });

  const parsed: unknown = await response.json().catch(() => null);

  return { body: parsed, response };
};

/**
 * Starts a UICapsule agent session on this deployment's eve API and returns its id. The session is
 * created empty, handed to `bind`, and only then sent `message`: whatever the first turn reads about
 * the session (the reference it builds, the files its sandbox is given) is in place before it runs.
 */
export const startAgentSession = async (
  message: string,
  bind: (sessionId: string) => Promise<void>,
) => {
  const created = await postSession("/eve/v1/session");
  const session = createdSchema.safeParse(created.body);

  if (!created.response.ok || !session.success) {
    throw new Error(
      `The agent did not start (${created.response.status}): ${JSON.stringify(created.body)}`,
    );
  }

  const { sessionId } = session.data;
  await bind(sessionId);

  const sent = await postSession(`/eve/v1/session/${encodeURIComponent(sessionId)}`, { message });

  if (!sent.response.ok) {
    throw new Error(
      `The agent did not take its first message (${sent.response.status}): ${JSON.stringify(sent.body)}`,
    );
  }

  return sessionId;
};

/** Ends an agent session for good, its running turn included. One that can't be ended is only logged. */
export const endAgentSession = async (sessionId: string, reason: string) => {
  try {
    const { body, response } = await postSession(
      `/eve/v1/session/${encodeURIComponent(sessionId)}/end`,
      { reason },
    );

    if (!response.ok) {
      console.error("[agent-session] end refused", sessionId, response.status, body);
    }
  } catch (error) {
    console.error("[agent-session] end failed", sessionId, error);
  }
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
