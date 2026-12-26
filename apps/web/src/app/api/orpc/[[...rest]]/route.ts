import type { NextRequest } from "next/server";
import { appRouter, createORPCContext } from "@repo/service";
import { ORPCError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";

import { refuseCrossOrigin } from "#/lib/request-origin.ts";

/** A visitor's request imports its link's media before it is filed, so the answer can wait on a slow site. */
export const maxDuration = 300;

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

const handleRequest = async (req: NextRequest) => {
  const refused = refuseCrossOrigin(req);

  if (refused) {
    return refused;
  }

  const { response } = await handler.handle(req, {
    context: createORPCContext(req.headers),
    prefix: "/api/orpc",
  });

  return response ?? new Response("Not found", { status: 404 });
};

export { handleRequest as GET, handleRequest as POST };
