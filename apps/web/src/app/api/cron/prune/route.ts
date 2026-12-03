import { pruneStorage } from "@repo/service/storage/prune";

export const GET = async (request: Request) => {
  const secret = process.env.CRON_SECRET;

  if (
    secret === undefined ||
    secret === "" ||
    request.headers.get("authorization") !== `Bearer ${secret}`
  ) {
    return new Response("Unauthorized", { status: 401 });
  }

  return Response.json(await pruneStorage());
};
