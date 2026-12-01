import { contract } from "@repo/contract";
import { implement, ORPCError, os as builder } from "@orpc/server";

import { getAuth } from "./auth/auth.ts";

/**
 * `featuredChanged` runs after a procedure that may change what the gallery features, so the host
 * can expire whatever it caches of that list.
 */
export const createORPCContext = (headers: Headers, featuredChanged: () => void) => ({
  featuredChanged,
  headers,
});

type ORPCContext = ReturnType<typeof createORPCContext>;

/** Implements @repo/contract. `.use` on the implementer runs before input validation, so
 * anonymous callers get UNAUTHORIZED rather than BAD_REQUEST; `.use` on a procedure runs after it.
 * Feature routers are plain objects: `.router()` would re-apply implementer middleware. */
export const os = implement(contract).$context<ORPCContext>();

/** Pairs with `protectedBase`. Apply as `os.<feature>.use(requireSession)`. */
export const requireSession = builder
  .$context<ORPCContext>()
  .middleware(async ({ context, next }) => {
    const session = await getAuth().api.getSession({ headers: context.headers });

    if (!session) {
      throw new ORPCError("UNAUTHORIZED", {
        message: "You must be logged in to access this resource",
      });
    }

    return await next({ context: { session } });
  });

/** For public procedures that act for whoever is signed in, or for nobody. */
export const optionalSession = builder
  .$context<ORPCContext>()
  .middleware(async ({ context, next }) => {
    const session = await getAuth().api.getSession({ headers: context.headers });

    return await next({ context: { session } });
  });

/** Pairs with `protectedBase` for admin procedures: an anonymous caller is UNAUTHORIZED, anyone else FORBIDDEN. */
export const requireAdmin = builder
  .$context<ORPCContext>()
  .middleware(async ({ context, next }) => {
    const session = await getAuth().api.getSession({ headers: context.headers });

    if (!session) {
      throw new ORPCError("UNAUTHORIZED", { message: "Sign in as an admin" });
    }

    if (session.user.role !== "admin") {
      throw new ORPCError("FORBIDDEN", { message: "Admins only" });
    }

    return await next({ context: { session } });
  });
