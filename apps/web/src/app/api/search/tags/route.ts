import { connection } from "next/server";
import { catalogSearch } from "@repo/service/search/search-store";

import { refuseCrossOrigin } from "#/lib/request-origin.ts";

export const GET = async (request: Request) => {
  const refused = refuseCrossOrigin(request);

  if (refused) {
    return refused;
  }

  await connection();

  try {
    return Response.json(await catalogSearch().additionalTags(), {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch (error) {
    console.error("Indexed tags unavailable", error);

    return new Response(null, { headers: { "Cache-Control": "no-store" }, status: 503 });
  }
};
