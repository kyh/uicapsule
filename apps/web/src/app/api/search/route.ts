import { readBody } from "@repo/service/read-body";
import { getAllContent } from "#/lib/content/content-data.ts";
import { refuseCrossOrigin } from "#/lib/request-origin.ts";
import { fallbackResults } from "#/lib/search/fallback.ts";
import { searchInput } from "#/lib/search/query.ts";
import { InvalidImageError, embeddingSearch } from "#/lib/search/service.ts";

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

  const input = searchInput.safeParse(await new Response(body).json().catch(() => null));

  if (!input.success) {
    return new Response(null, { status: 400 });
  }

  try {
    const indexed = await embeddingSearch(input.data);
    const results = indexed?.results ?? fallbackResults(await getAllContent(), input.data);

    return Response.json(
      results.map(({ name, slug, tags, preview, colors }) => ({
        colors,
        name,
        preview,
        slug,
        tags,
      })),
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    if (error instanceof InvalidImageError) {
      return new Response(null, { status: 400 });
    }

    throw error;
  }
};
