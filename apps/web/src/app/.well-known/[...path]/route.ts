import { getAuth } from "@repo/service/auth";

export const GET = async (request: Request) => await getAuth().handler(request);
export const HEAD = GET;
