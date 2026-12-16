import { getIP } from "better-auth/api";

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

/**
 * The caller's address by the same rule better-auth's rate limits key on, or `local` when no
 * header can be trusted for one, so every allowance counts one address per client.
 */
export const clientAddressOf = (source: Pick<Env, "VERCEL">, headers: Headers) =>
  getIP(headers, { advanced: { ipAddress: clientIpOptionsOf(source) } }) ?? "local";
