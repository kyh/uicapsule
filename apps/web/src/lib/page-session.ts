import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@repo/service/auth";

import { loginHref } from "./next-path.ts";

/**
 * The visitor's session, read for a page. A page can't send the renewed cookie a refresh would
 * set, so it never refreshes.
 */
export const pageSession = async () =>
  await getAuth().api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  });

/** The visitor's session, or a redirect to sign in that comes back to `path`. */
export const requirePageSession = async (path: string) => {
  const session = await pageSession();

  if (!session) {
    redirect(loginHref(path));
  }

  return session;
};
