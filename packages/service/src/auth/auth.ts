import "server-only";
import { getDb } from "@repo/db/drizzle-client";
import type { Db } from "@repo/db/drizzle-client";
import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
// WARNING: keep the relations-v2 entry; the default adapter reads db._.fullSchema, which drizzle 1.0 removed.
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { emailOTP } from "better-auth/plugins";

import { env } from "../env.ts";
import type { Env } from "../env.ts";
import { baseUrlOf } from "./base-url.ts";
import { clientIpOptionsOf } from "./client-ip.ts";
import {
  SIGN_IN_CODE_OFF_WARNING,
  guardSignInCodes,
  signInCodeModeOf,
  signInCodeSenderOf,
} from "./sign-in-code-email.ts";

/** better-auth's options for an environment, apart from the database, which `createAuth` adds. */
export const authOptionsOf = (source: Env) => {
  const signInCodeMode = signInCodeModeOf(source, source.NODE_ENV === "production");

  return {
    advanced: { ipAddress: clientIpOptionsOf(source) },
    baseURL: baseUrlOf(source),
    hooks: { before: guardSignInCodes(signInCodeMode) },
    plugins: [emailOTP({ sendVerificationOTP: signInCodeSenderOf(signInCodeMode, source) })],
    rateLimit: {
      enabled: true,
      max: 10,
      storage: "database",
      window: 60,
    },
    secret: source.BETTER_AUTH_SECRET,
  } satisfies BetterAuthOptions;
};

/** better-auth for an environment on a Drizzle database: the app's own in `getAuth`, a test database in tests. */
export const createAuth = (source: Env, db: Db) =>
  betterAuth({
    ...authOptionsOf(source),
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
