import { appRouter, createORPCContext } from "@repo/service";
import { ORPCError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";

import { isAllowedOrigin } from "#/lib/request-origin.ts";

const handler = new RPCHandler(appRouter, {
  clientInterceptors: [
    async (options) => {
      try {
        return await options.next();
      } catch (error) {
        if (!(error instanceof ORPCError)) {
          console.error(">>> oRPC Error", error);
        }

        throw error;
      }
    },
  ],
});

/**
 * `/api/orpc`'s handler, given what to run when the gallery's featured set changes. The route
 * passes the Next cache expiry; tests pass a no-op, since plain Node can't load `next/cache`.
 */
export const rpcHandler = (featuredChanged: () => void) => async (request: Request) => {
  if (!isAllowedOrigin(request)) {
    return new Response("Cross-origin request blocked.", { status: 403 });
  }

  const { response } = await handler.handle(request, {
    context: createORPCContext(request.headers, featuredChanged),
    prefix: "/api/orpc",
  });

  return response ?? new Response("Not found", { status: 404 });
};
