import type { ValidateUserInfoResult, ValidateUserInfoSource } from "better-auth";
import type { GenericOAuthConfig } from "better-auth/plugins";
import { createAuthMiddleware } from "better-auth/api";
import { z } from "zod";

export const CHATGPT_PROVIDER_ID = "chatgpt";

/** The issuer of every ChatGPT ID token, and the `iss` on every redirect back from OpenAI. */
export const CHATGPT_ISSUER = "https://auth.openai.com";

const verifiedChatGPTEmailSchema = z.object({
  email: z.string().regex(/^[!-~]+$/u),
  email_verified: z.literal(true),
});

const chatgptCallbackSchema = z.object({ iss: z.literal(CHATGPT_ISSUER) });

const UNPROVED_EMAIL = {
  error: "email_not_verified",
  errorDescription: "OpenAI has not verified this email address.",
} satisfies ValidateUserInfoResult;

/**
 * better-auth's `user.validateUserInfo`: refuses a ChatGPT sign-in, sign-up or link unless OpenAI
 * verified the address and it is ASCII, whose case folds the same in every lookup. So no account is
 * made on, or linked by, an address nobody proved.
 */
export const refuseUnprovedChatGPTEmail = ({ source }: { source: ValidateUserInfoSource }) =>
  source.oauth?.providerId === CHATGPT_PROVIDER_ID &&
  !verifiedChatGPTEmailSchema.safeParse(source.oauth.profile).success
    ? UNPROVED_EMAIL
    : undefined;

/** Sign-in with ChatGPT as an OpenID provider, or null while the app has no OpenAI client. */
export const chatgptSignInOf = (source: {
  CHATGPT_CLIENT_ID?: string | undefined;
  CHATGPT_CLIENT_SECRET?: string | undefined;
}) => {
  const clientId = source.CHATGPT_CLIENT_ID;
  const clientSecret = source.CHATGPT_CLIENT_SECRET;

  if (clientId === undefined || clientSecret === undefined) {
    return null;
  }

  return {
    clientId,
    clientSecret,
    discoveryUrl: `${CHATGPT_ISSUER}/.well-known/openid-configuration`,
    name: "ChatGPT",
    pkce: true,
    providerId: CHATGPT_PROVIDER_ID,
    requireIdTokenVerification: true,
    scopes: ["openid", "email", "profile"],
    tokenEndpointAuth: { method: "client_secret_basic" },
  } satisfies GenericOAuthConfig;
};

// WARNING: better-auth accepts a callback with no `iss`; OpenAI's discovery document promises one, so RFC 9207 refuses it.
export const requireChatGPTIssuer = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/callback/:id" || ctx.params?.id !== CHATGPT_PROVIDER_ID) {
    return;
  }

  const callback = await chatgptCallbackSchema.safeParseAsync(ctx.query);

  if (callback.success) {
    return;
  }

  const errorURL = ctx.context.options.onAPIError?.errorURL ?? `${ctx.context.baseURL}/error`;

  throw ctx.redirect(`${errorURL}?error=issuer_mismatch`);
});
