import "server-only";

import { getAuth } from "../auth/auth.ts";
import { openAgentStream } from "./agent-session.ts";
import { findBuildBySession, findBuildReferenceIds } from "./build-store.ts";

/** The read parameters of eve's session stream that a reader may pass through. */
const STREAM_PARAMS = ["startIndex", "includeTailIndex", "follow"] as const;

/** eve's response headers a reader needs: the content type, the stream version and tail index. */
const passesThrough = (name: string) => name === "content-type" || name.startsWith("x-eve-");

const refuse = (status: 401 | 404, code: string, error: string) =>
  Response.json({ code, error, ok: false }, { status });

/**
 * One of a reference's agent builds, streamed to its owner: eve's stored session stream, read as a service
 * and passed through unchanged, so `useEveAgent` on the page resumes it from any line after a
 * reload or a dropped connection. Only the build's owner reads it, and only under the reference it builds.
 */
export const referenceBuildStream = async (
  request: Request,
  referenceId: string,
  sessionId: string,
) => {
  const session = await getAuth().api.getSession({ headers: request.headers });

  if (!session) {
    return refuse(401, "unauthorized", "Sign in to follow this build.");
  }

  const build = await findBuildBySession(sessionId);

  if (
    build?.userId !== session.user.id ||
    build.builder !== "agent" ||
    !(await findBuildReferenceIds(build.id)).includes(referenceId)
  ) {
    return refuse(404, "not_found", "No agent build with that session on this reference.");
  }

  const from = new URL(request.url).searchParams;
  const search = new URLSearchParams();

  for (const name of STREAM_PARAMS) {
    const value = from.get(name);

    if (value !== null) {
      search.set(name, value);
    }
  }

  const upstream = await openAgentStream(sessionId, search, request.signal);
  const headers = new Headers({ "cache-control": "no-store" });

  for (const [name, value] of upstream.headers) {
    if (passesThrough(name)) {
      headers.set(name, value);
    }
  }

  return new Response(upstream.body, { headers, status: upstream.status });
};
