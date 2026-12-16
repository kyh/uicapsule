import { getAllContent } from "#/lib/content/content-data.ts";
import { galleryEntry, searchEntries } from "#/lib/agent/mcp-catalog.ts";
import type { SearchInput } from "#/lib/search/query.ts";
import { gatewayEnabled } from "#/lib/search/providers.ts";
import { searchInput } from "#/lib/search/query.ts";
import { InvalidImageError, search } from "#/lib/search/service.ts";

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
  if (request.headers.get("content-type")?.startsWith("application/json") !== true) {
    return new Response(null, { status: 415 });
  }

  if (Number(request.headers.get("content-length")) > 1_410_000) {
    return new Response(null, { status: 413 });
  }

  const input = searchInput.safeParse(await request.json().catch(() => null));

  if (!input.success) {
    return new Response(null, { status: 400 });
  }

  try {
    const quick = new URL(request.url).searchParams.has("quick");
    const indexed = await search(input.data, quick);
    const results = indexed ?? (await fallback(input.data));

    const canRefine = Boolean(
      indexed && gatewayEnabled() && (Boolean(input.data.query) || input.data.image !== undefined),
    );

    return Response.json(
      results.map(({ name, slug, tags, preview, colors }) => ({
        colors,
        name,
        preview,
        slug,
        tags,
      })),
      {
        headers: { "Cache-Control": "no-store", "X-Search-Refine": quick && canRefine ? "1" : "0" },
      },
    );
  } catch (error) {
    if (error instanceof InvalidImageError) {
      return new Response(null, { status: 400 });
    }

    throw error;
  }
};
