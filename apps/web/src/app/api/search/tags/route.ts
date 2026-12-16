import { connection } from "next/server";
import { catalogSearch } from "@repo/service/search";

import { isAllowedOrigin } from "#/lib/request-origin.ts";

export const GET = async (request: Request) => {
  if (!isAllowedOrigin(request)) {
    return new Response("Cross-origin request blocked.", { status: 403 });
  }

  await connection();

  return Response.json(
    await catalogSearch()
      .additionalTags()
      .catch(() => ({})),
    {
      headers: { "Cache-Control": "public, max-age=60" },
    },
  );
};
