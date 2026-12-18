import { clientAddress } from "@repo/service/hourly-allowance";
import { readBody } from "@repo/service/read-body";
import { z } from "zod";
import { getAllContent } from "#/lib/content/content-data.ts";
import { refuseCrossOrigin } from "#/lib/request-origin.ts";
import { fallbackResults } from "#/lib/search/fallback.ts";
import { searchInput } from "#/lib/search/query.ts";
import { InvalidImageError, agentSearch, embeddingSearch } from "#/lib/search/service.ts";

const webSearchInput = searchInput.extend({ mode: z.enum(["standard", "ai"]).optional() });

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

    const indexed =
      mode === "ai"
        ? await agentSearch(search, clientAddress(request.headers))
        : await embeddingSearch(search);

    const results = indexed?.results ?? fallbackResults(await getAllContent(), search);
    const headers = new Headers({ "Cache-Control": "no-store" });

    if (indexed !== null && "limited" in indexed && indexed.limited === true) {
      headers.set("X-Search-Limited", "1");
    }

    return Response.json(
      results.map(({ name, slug, tags, preview, colors }) => ({
        colors,
        name,
        preview,
        slug,
        tags,
      })),
      {
        headers,
      },
    );
  } catch (error) {
    if (error instanceof InvalidImageError) {
      return new Response(null, { status: 400 });
    }

    throw error;
  }
};
