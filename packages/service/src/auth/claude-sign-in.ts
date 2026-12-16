import type { GenericOAuthConfig, GenericOAuthUserInfo } from "better-auth/plugins";
import { createAuthMiddleware } from "better-auth/api";
import { z } from "zod";

export const CLAUDE_PROVIDER_ID = "claude";

/** The issuer of every Claude ID token, and the `iss` on every redirect back from Claude. */
export const CLAUDE_ISSUER = "https://identity.anthropic.com/users";

const verifiedClaudeEmailSchema = z.object({
  email: z.string().regex(/^[!-~]+$/u),
  email_verified: z.literal(true),
});

const claudeCallbackSchema = z.object({ iss: z.literal(CLAUDE_ISSUER) });

/**
 * Claude's own word that it checked the address, and only for an address whose case folds the
 * same in every lookup, since Claude's guide matches accounts by lowercasing A to Z alone.
 */
export const claudeEmailVerifiedOf = (profile: GenericOAuthUserInfo) =>
  verifiedClaudeEmailSchema.safeParse(profile).success;

/**
 * The user a Claude profile signs in as: its address only when Claude verified it and it is ASCII.
 * Without one better-auth refuses the sign-in (`email_not_found`), so no account is made on, or
 * linked by, an address nobody proved.
 */
export const claudeUserOf = (profile: GenericOAuthUserInfo) =>
  claudeEmailVerifiedOf(profile) ? { emailVerified: true } : { email: "", emailVerified: false };

/** Sign-in with Claude as an OpenID provider, or null while the app has no Claude client. */
export const claudeSignInOf = (source: {
  CLAUDE_CLIENT_ID?: string | undefined;
  CLAUDE_CLIENT_SECRET?: string | undefined;
}) => {
  const clientId = source.CLAUDE_CLIENT_ID;
  const clientSecret = source.CLAUDE_CLIENT_SECRET;

  if (clientId === undefined || clientSecret === undefined) {
    return null;
  }

  return {
    clientId,
    clientSecret,
    discoveryUrl: `${CLAUDE_ISSUER}/.well-known/openid-configuration`,
    mapProfileToUser: claudeUserOf,
    name: "Claude",
    pkce: true,
    providerId: CLAUDE_PROVIDER_ID,
    requireIdTokenVerification: true,
    scopes: ["openid", "email", "profile"],
    tokenEndpointAuth: { method: "client_secret_post" },
  } satisfies GenericOAuthConfig;
};

// WARNING: better-auth accepts a callback with no `iss`; Claude's guide refuses one.
export const requireClaudeIssuer = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/callback/:id" || ctx.params?.id !== CLAUDE_PROVIDER_ID) {
    return;
  }

  const callback = await claudeCallbackSchema.safeParseAsync(ctx.query);

  if (callback.success) {
    return;
  }

  const errorURL = ctx.context.options.onAPIError?.errorURL ?? `${ctx.context.baseURL}/error`;

  throw ctx.redirect(`${errorURL}?error=issuer_mismatch`);
});
