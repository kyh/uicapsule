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

const vercelBaseUrl = (...hosts: (string | undefined)[]) => {
  const allowedHosts = hosts.filter((host) => host !== undefined);

  return {
    allowedHosts,
    fallback: `https://${allowedHosts[0]}`,
    protocol: "https",
  } satisfies BaseURLConfig;
};

/** better-auth's `baseURL`: the deployment's hosts on Vercel, else `BETTER_AUTH_URL`, else localhost. */
export const baseUrlOf = (source: BaseUrlEnv) => {
  if (source.VERCEL_ENV === "production") {
    return vercelBaseUrl(source.VERCEL_PROJECT_PRODUCTION_URL);
  }

  if (source.VERCEL_ENV === "preview") {
    return vercelBaseUrl(source.VERCEL_URL, source.VERCEL_BRANCH_URL);
  }

  return source.BETTER_AUTH_URL ?? "http://localhost:3000";
};

/**
 * The one origin a deployment mints OAuth tokens and signed URLs for. Unlike `baseUrlOf`, a preview
 * has to pick one of its hosts: the branch URL, which survives redeploys.
 */
export const canonicalOriginOf = (source: BaseUrlEnv) => {
  if (source.VERCEL_ENV === "production") {
    return `https://${source.VERCEL_PROJECT_PRODUCTION_URL}`;
  }

  if (source.VERCEL_ENV === "preview") {
    return `https://${source.VERCEL_BRANCH_URL ?? source.VERCEL_URL}`;
  }

  return source.BETTER_AUTH_URL ?? "http://localhost:3000";
};
