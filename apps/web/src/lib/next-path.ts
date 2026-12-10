/**
 * Where to go after signing in: `next` from a query string when it resolves to a page on `origin`,
 * as a path, else null. It is resolved the way the browser will resolve it, so a full URL, a
 * protocol-relative `//host`, `/\host` or a tab or newline the parser drops can't send a fresh
 * sign-in elsewhere.
 */
export const nextPath = (search: string, origin: string) => {
  const next = new URLSearchParams(search).get("next");

  if (next === null || !next.startsWith("/") || !URL.canParse(next, origin)) {
    return null;
  }

  const url = new URL(next, origin);

  return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : null;
};
