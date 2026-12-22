import { extensionOrigins } from "./env.ts";

const parseOrigins = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

/**
 * Whether a request may reach oRPC or search: no Origin (not a browser), the app's own origin, or a
 * browser-extension origin listed in `EXTENSION_ORIGINS`.
 */
export const isAllowedOrigin = (
  request: Request,
  allowed: string | undefined = extensionOrigins(),
) => {
  const origin = request.headers.get("origin");

  if (origin === null || origin === new URL(request.url).origin) {
    return true;
  }

  return parseOrigins(allowed).includes(origin);
};

/** The 403 for a request `isAllowedOrigin` refuses, or null when it may go on. */
export const refuseCrossOrigin = (request: Request, allowed?: string) =>
  isAllowedOrigin(request, allowed)
    ? null
    : new Response("Cross-origin request blocked.", { status: 403 });
