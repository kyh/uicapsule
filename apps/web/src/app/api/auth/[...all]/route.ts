import { getAuth } from "@repo/service/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(async (request) => await getAuth().handler(request));
