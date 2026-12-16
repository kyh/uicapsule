import { connection } from "next/server";
import { catalogSearch } from "@repo/service/search";

export const GET = async () => {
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
