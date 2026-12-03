import type { BaseURLConfig } from "better-auth";

import type { Env } from "../env.ts";

type BaseUrlEnv = Pick<
  Env,
  | "BETTER_AUTH_URL"
  | "VERCEL_BRANCH_URL"
  | "VERCEL_ENV"
  | "VERCEL_PROJECT_PRODUCTION_URL"
  | "VERCEL_URL"
>;

const vercelHosts = (source: BaseUrlEnv) => {
  if (source.VERCEL_ENV === "production") {
    return [source.VERCEL_PROJECT_PRODUCTION_URL].filter((host) => host !== undefined);
  }

  if (source.VERCEL_ENV === "preview") {
    return [source.VERCEL_URL, source.VERCEL_BRANCH_URL].filter((host) => host !== undefined);
  }

  return [];
};

const localOrigin = (source: BaseUrlEnv) => source.BETTER_AUTH_URL ?? "http://localhost:3000";

/**
 * better-auth's `baseURL`: the deployment's hosts on Vercel, else `BETTER_AUTH_URL`, else localhost.
 * `VERCEL_ENV` alone is not Vercel: `vercel env pull` writes it without the hosts, which is how the
 * `:remote` scripts run.
 */
export const baseUrlOf = (source: BaseUrlEnv) => {
  const [first, ...rest] = vercelHosts(source);

  if (first === undefined) {
    return localOrigin(source);
  }

  return {
    allowedHosts: [first, ...rest],
    fallback: `https://${first}`,
    protocol: "https",
  } satisfies BaseURLConfig;
};

/**
 * The one origin a deployment mints OAuth tokens and signed URLs for. Unlike `baseUrlOf`, a preview
 * has to pick one of its hosts: the branch URL, which survives redeploys.
 */
export const canonicalOriginOf = (source: BaseUrlEnv) => {
  const host =
    source.VERCEL_ENV === "preview"
      ? (source.VERCEL_BRANCH_URL ?? source.VERCEL_URL)
      : vercelHosts(source)[0];

  return host === undefined ? localOrigin(source) : `https://${host}`;
};
