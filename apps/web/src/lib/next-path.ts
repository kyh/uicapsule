/**
 * Where to go after signing in: `next` from a query string when it resolves to a page on `origin`,
 * as that page's full URL, else null. It is resolved the way the browser resolves it and handed back
 * resolved, never re-parsed as a path, so no full URL, `//host`, `/\host`, dropped tab or newline,
 * or `/..//host` can send a fresh sign-in elsewhere.
 */
export const nextPath = (search: string, origin: string) => {
  const next = new URLSearchParams(search).get("next");

  if (next === null || !next.startsWith("/") || !URL.canParse(next, origin)) {
    return null;
  }

  const url = new URL(next, origin);

  return url.origin === origin ? url.href : null;
};

/** The sign-in page, sending the visitor back to `path` (a path on this site) once signed in. */
export const loginHref = (path: string) => `/auth/login?next=${encodeURIComponent(path)}`;
