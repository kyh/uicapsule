import { getAuth } from "@repo/service/auth";
import { clientAddress } from "@repo/service/hourly-allowance";
import { readBody } from "@repo/service/read-body";
import { z } from "zod";
import { getAllComponents } from "#/lib/references/component-data.ts";
import { refuseCrossOrigin } from "#/lib/request-origin.ts";
import { resolveResults } from "#/lib/search/account-results.ts";
import { answerOf } from "#/lib/search/answer-of.ts";
import { fallbackResults } from "#/lib/search/fallback.ts";
import { searchInput } from "#/lib/search/query.ts";
import { InvalidImageError, agentSearch, embeddingSearch } from "#/lib/search/service.ts";

const webSearchInput = searchInput.extend({ mode: z.enum(["standard", "ai"]).optional() });

const viewerOf = async (request: Request) => {
  const session = await getAuth().api.getSession({
    headers: request.headers,
    query: { disableRefresh: true },
  });

  return session?.user ?? null;
};

const answersFor = async (...found: Parameters<typeof resolveResults>) => {
  const resolved = await resolveResults(...found);

  return resolved.map(answerOf);
};

export const POST = async (request: Request) => {
  const refused = refuseCrossOrigin(request);

  if (refused) {
    return refused;
  }

  if (request.headers.get("content-type")?.startsWith("application/json") !== true) {
    return new Response(null, { status: 415 });
  }

  const body = await readBody(request, 1_410_000);

  if (body === null) {
    return new Response(null, { status: 413 });
  }

  const input = webSearchInput.safeParse(await new Response(body).json().catch(() => null));

  if (!input.success) {
    return new Response(null, { status: 400 });
  }

  try {
    const { mode, ...search } = input.data;
    const viewer = await viewerOf(request);
    const scope = { viewerId: viewer?.id ?? null };

    const indexed =
      mode === "ai"
        ? await agentSearch(search, clientAddress(request.headers), scope)
        : await embeddingSearch(search, scope);

    const results =
      indexed === null
        ? fallbackResults(await getAllComponents(), search)
        : await answersFor(indexed.results, viewer);

    const headers = new Headers({ "Cache-Control": "no-store" });

    if (indexed !== null && "limited" in indexed && indexed.limited === true) {
      headers.set("X-Search-Limited", "1");
    }

    return Response.json(results, { headers });
  } catch (error) {
    if (error instanceof InvalidImageError) {
      return new Response(null, { status: 400 });
    }

    throw error;
  }
};
