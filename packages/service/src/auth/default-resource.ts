import type { BetterAuthPlugin } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { z } from "zod";

const authorizeQuerySchema = z.looseObject({ resource: z.unknown().optional() });

/**
 * Binds an authorization request that names no RFC 8707 `resource` to `resource`. ChatGPT's per-app
 * connector sends none, and better-auth sets a token's `aud` only from it, so `/mcp` would refuse
 * the token. The code exchange and refreshes fall back to what is kept here.
 */
export const defaultResource = (resource: string) =>
  ({
    hooks: {
      before: [
        {
          handler: createAuthMiddleware(async (ctx) => {
            const query = await authorizeQuerySchema.safeParseAsync(ctx.query ?? {});

            return query.success && (query.data.resource ?? "") === ""
              ? { context: { query: { ...query.data, resource } } }
              : undefined;
          }),
          matcher: (ctx) => ctx.path === "/oauth2/authorize" && ctx.method === "GET",
        },
      ],
    },
    id: "default-resource",
  }) satisfies BetterAuthPlugin;
