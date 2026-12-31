import "server-only";
import { handleSchema } from "@repo/contract/reference/component-schema";
import { getDb } from "@repo/db/drizzle-client";
import type { Db } from "@repo/db/drizzle-client";
import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
// WARNING: keep the relations-v2 entry; the default adapter reads db._.fullSchema, which drizzle 1.0 removed.
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { createAuthMiddleware } from "better-auth/api";
import { admin, emailOTP, genericOAuth, jwt, username } from "better-auth/plugins";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import type { ClientMetadataResourceFetch } from "@better-auth/oauth-provider";

import { deleteAccountFiles, sweepDeletedAccountFiles } from "../account/account-files.ts";
import { env } from "../env.ts";
import type { Env } from "../env.ts";
import { baseUrlOf, canonicalOriginOf } from "./base-url.ts";
import {
  chatgptSignInOf,
  refuseUnprovedChatGPTEmail,
  requireChatGPTIssuer,
} from "./chatgpt-sign-in.ts";
import {
  claudeSignInOf,
  refuseUnprovedClaudeEmail,
  requireClaudeIssuer,
} from "./claude-sign-in.ts";
import { clientIpOptionsOf } from "./client-ip.ts";
import { defaultResource } from "./default-resource.ts";
import { reviewerCodeOf, reviewerSignInOf } from "./reviewer-sign-in.ts";
import { logRefusedToken } from "./token-refusal-log.ts";
import { claimUnsetUsername, lockUsername, usernameFieldSchema } from "./username-lock.ts";
import {
  SIGN_IN_CODE_OFF_WARNING,
  guardSignInCodes,
  signInCodeModeOf,
  signInCodeSenderOf,
} from "./sign-in-code-email.ts";
import type { SignInCodeLog } from "./sign-in-code-email.ts";

const authIssuerOf = (source: Env) => `${canonicalOriginOf(source)}/api/auth`;

const mcpResourceOf = (source: Env) => `${canonicalOriginOf(source)}/mcp`;

/**
 * better-auth's options for an environment, apart from the database, which `createAuth` adds.
 * `log` receives the sign-in codes a deployment without email logs instead of sending, and
 * `fetchClientMetadata` fetches the document an MCP client's id points at.
 */
export const authOptionsOf = (
  source: Env,
  {
    fetchClientMetadata = fetchClientMetadataResource,
    log,
  }: { fetchClientMetadata?: ClientMetadataResourceFetch; log?: SignInCodeLog } = {},
) => {
  const signInCodeMode = signInCodeModeOf(source, source.NODE_ENV === "production");
  const reviewer = reviewerSignInOf(source.REVIEWER_EMAIL, source.REVIEWER_CODE);
  const claudeSignIn = claudeSignInOf(source);
  const chatgptSignIn = chatgptSignInOf(source);
  const guardCodes = guardSignInCodes(signInCodeMode, reviewer);

  return {
    advanced: { ipAddress: clientIpOptionsOf(source) },
    baseURL: baseUrlOf(source),
    databaseHooks: {
      user: {
        delete: {
          after: async (deleted) => {
            await sweepDeletedAccountFiles(deleted.id);
          },
          before: async (deleted) => {
            await deleteAccountFiles(deleted.id);
          },
        },
        update: {
          before: async (changes, ctx) => {
            const requested = usernameFieldSchema.safeParse(changes).data?.username;
            const userId = ctx?.context.session?.user.id;

            if (requested === undefined || userId === undefined) {
              return true;
            }

            if (
              ctx?.path === "/update-user" &&
              requested !== null &&
              (await claimUnsetUsername(ctx.context.adapter, userId, changes))
            ) {
              return false;
            }

            const current = await ctx?.context.internalAdapter.findUserById(userId);
            lockUsername(requested, usernameFieldSchema.safeParse(current).data?.username);

            return true;
          },
        },
      },
    },
    disabledPaths: ["/token"],
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        logRefusedToken(ctx);
        await Promise.resolve();
      }),
      before: createAuthMiddleware(async (ctx) => {
        await requireClaudeIssuer(ctx);
        await requireChatGPTIssuer(ctx);
        await guardCodes(ctx);
      }),
    },
    onAPIError: { errorURL: "/auth/error" },
    plugins: [
      emailOTP({
        generateOTP: reviewerCodeOf(reviewer),
        sendVerificationOTP: signInCodeSenderOf(signInCodeMode, source, reviewer, { log }),
        storeOTP: "hashed",
      }),
      admin(),
      jwt({ disableSettingJwtHeader: true, jwt: { issuer: authIssuerOf(source) } }),
      mcp({
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
        consentPage: "/auth/consent",
        loginPage: "/auth/login",
        rateLimit: { register: { max: 3, window: 60 } },
        resource: mcpResourceOf(source),
      }),
      defaultResource(mcpResourceOf(source)),
      cimd({ fetchClientMetadataResource: fetchClientMetadata, metadataProfile: "mcp-2026-07-28" }),
      genericOAuth({
        config: [claudeSignIn, chatgptSignIn].filter((provider) => provider !== null),
      }),
      username({
        displayUsername: false,
        maxUsernameLength: 39,
        minUsernameLength: 3,
        usernameValidator: (value) => handleSchema.safeParse(value).success,
      }),
    ],
    rateLimit: {
      enabled: true,
      max: 10,
      storage: "database",
      window: 60,
    },
    secret: source.BETTER_AUTH_SECRET,
    user: {
      deleteUser: { enabled: true },
      validateUserInfo: (info) =>
        refuseUnprovedClaudeEmail(info) ?? refuseUnprovedChatGPTEmail(info),
    },
  } satisfies BetterAuthOptions;
};

/** better-auth for an environment on a Drizzle database: the app's own in `getAuth`, a test database in tests. */
export const createAuth = (source: Env, db: Db, deps?: Parameters<typeof authOptionsOf>[1]) =>
  betterAuth({
    ...authOptionsOf(source, deps),
    database: drizzleAdapter(db, {
      provider: "sqlite",
    }),
  });

const createAppAuth = () => {
  if (signInCodeModeOf(env, env.NODE_ENV === "production") === "off") {
    console.warn(`[sign-in-code] ${SIGN_IN_CODE_OFF_WARNING}`);
  }

  return createAuth(env, getDb());
};

let instance: ReturnType<typeof createAuth> | undefined;

/** better-auth, built on first use, so importing this module (a build, a prerender) constructs nothing. */
export const getAuth = () => {
  instance ??= createAppAuth();

  return instance;
};

/** The one origin OAuth tokens and signed upload URLs are minted for. */
export const canonicalOrigin = () => canonicalOriginOf(env);

/** The issuer of every JWT, pinned so a token minted through any of a deployment's hosts verifies. */
export const AUTH_ISSUER = authIssuerOf(env);

/** Whether sign-in offers Claude: only once the app has a Claude client. */
export const CLAUDE_SIGN_IN = claudeSignInOf(env) !== null;

/** Whether sign-in offers ChatGPT: only once the app has an OpenAI client. */
export const CHATGPT_SIGN_IN = chatgptSignInOf(env) !== null;

/** The MCP server: the protected resource every MCP access token is bound to, for publishing. */
export const MCP_RESOURCE = mcpResourceOf(env);
