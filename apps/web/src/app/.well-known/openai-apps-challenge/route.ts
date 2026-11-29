/**
 * `/.well-known/openai-apps-challenge` — the token OpenAI's plugin portal checks to
 * verify that whoever submits the uicapsule plugin controls this domain.
 */
export const GET = () => {
  const token = process.env.OPENAI_APPS_CHALLENGE;

  if (token === undefined || token === "") {
    return new Response("Not found", { status: 404 });
  }

  return new Response(token, {
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
  });
};
