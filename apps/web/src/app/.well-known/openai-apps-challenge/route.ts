import { openaiAppsChallenge } from "#/lib/server/env.ts";

/**
 * `/.well-known/openai-apps-challenge` — the token OpenAI's plugin portal checks to
 * verify that whoever submits the uicapsule plugin controls this domain.
 */
export const GET = () => {
  const token = openaiAppsChallenge();

  if (token === undefined) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(token, {
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
  });
};
