import type { Env } from "../env.ts";

// WARNING: Vercel overwrites this header on every request; anywhere else a client can send it, so pin it only on Vercel.
const VERCEL_CLIENT_IP_HEADER = "x-vercel-forwarded-for";

/**
 * better-auth's `advanced.ipAddress`, which keys its rate limits. Off Vercel it keeps
 * better-auth's default, `x-forwarded-for`: set `ipAddressHeaders` or `trustedProxies` there to
 * whatever your proxy guarantees.
 */
export const clientIpOptionsOf = ({ VERCEL }: Pick<Env, "VERCEL">) =>
  VERCEL === undefined ? {} : { ipAddressHeaders: [VERCEL_CLIENT_IP_HEADER] };
