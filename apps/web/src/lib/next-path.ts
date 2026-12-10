/**
 * Where to go after signing in: `next` from a query string when it is a path on this site, else
 * null. A full URL or a protocol-relative `//host` is refused, so a link can't send a fresh
 * sign-in elsewhere.
 */
export const nextPath = (search: string) => {
  const next = new URLSearchParams(search).get("next");

  return next !== null && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : null;
};
