import { clientAddress } from "@repo/service/hourly-allowance";
import { readBody } from "@repo/service/read-body";
import { getAllContent } from "#/lib/content/content-data.ts";
import { galleryEntry, searchEntries } from "#/lib/agent/mcp-catalog.ts";
import type { SearchInput } from "#/lib/search/query.ts";
import { isAllowedOrigin } from "#/lib/request-origin.ts";
import { searchInput } from "#/lib/search/query.ts";
import { InvalidImageError, billable, search } from "#/lib/search/service.ts";

const fallback = async (input: SearchInput) => {
  if (input.image !== undefined || (input.colors?.length ?? 0) > 0) {
    return [];
  }

  const all = await getAllContent();

  const entries = all
    .filter(
      (item) => input.installable === undefined || (item.type === "local") === input.installable,
    )
    .map(galleryEntry);

  return searchEntries(entries, { ...input, limit: input.limit + input.offset })
    .results.slice(input.offset)
    .map((entry) => ({
      name: entry.name,
      slug: entry.id,
      tags: entry.tags,
      colors: [],
      preview: entry.cover?.type === "video" ? entry.cover.poster : entry.cover?.url,
    }));
};

export const POST = async (request: Request) => {
  if (!isAllowedOrigin(request)) {
    return new Response("Cross-origin request blocked.", { status: 403 });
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
    const quick = new URL(request.url).searchParams.has("quick");
    const indexed = await search(input.data, quick ? null : clientAddress(request.headers));
    const results = indexed?.results ?? (await fallback(input.data));
    const refine = quick && indexed !== null && billable(input.data);

    return Response.json(
      results.map(({ name, slug, tags, preview, colors }) => ({
        colors,
        name,
        preview,
        slug,
        tags,
      })),
      {
        headers: {
          "Cache-Control": "no-store",
          "X-Search-Limited": indexed?.limited === true ? "1" : "0",
          "X-Search-Refine": refine ? "1" : "0",
        },
      },
    );
  } catch (error) {
    if (error instanceof InvalidImageError) {
      return new Response(null, { status: 400 });
    }

    throw error;
  }
};
