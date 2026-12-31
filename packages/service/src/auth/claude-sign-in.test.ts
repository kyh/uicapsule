import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, test } from "node:test";
import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins";

import { parseEnv } from "../env.ts";
import { authOptionsOf } from "./auth.ts";
import { CHATGPT_PROVIDER_ID } from "./chatgpt-sign-in.ts";
import {
  CLAUDE_ISSUER,
  CLAUDE_PROVIDER_ID,
  claudeSignInOf,
  refuseUnprovedClaudeEmail,
  requireClaudeIssuer,
} from "./claude-sign-in.ts";

const BASE_URL = "http://localhost:3000";

interface ClaudeClaims {
  email?: string;
  email_verified?: boolean | string;
}

const refusalOf = (profile: ClaudeClaims | undefined) =>
  refuseUnprovedClaudeEmail({
    source: {
      action: "create-user",
      method: "oauth",
      oauth: {
        profile: profile === undefined ? undefined : { ...profile },
        providerId: CLAUDE_PROVIDER_ID,
      },
    },
  })?.error;

const authWithClaude = () =>
  betterAuth({
    baseURL: BASE_URL,
    hooks: { before: requireClaudeIssuer },
    plugins: [
      genericOAuth({
        config: [
          {
            authorizationUrl: "https://auth.claude.com/oauth/authorize",
            clientId: "clid_test",
            clientSecret: "secret",
            providerId: CLAUDE_PROVIDER_ID,
            tokenUrl: "https://auth.claude.com/v1/oauth/token",
          },
        ],
      }),
    ],
    secret: randomBytes(32).toString("base64"),
  });

const returnFromClaude = async (query: string) =>
  await authWithClaude().handler(
    new Request(`${BASE_URL}/api/auth/callback/${CLAUDE_PROVIDER_ID}?${query}`),
  );

describe("sign-in with Claude", () => {
  test("stays off until the app has both a client id and a secret", () => {
    assert.equal(claudeSignInOf({}), null);
    assert.equal(claudeSignInOf({ CLAUDE_CLIENT_ID: "clid_test" }), null);
    assert.equal(claudeSignInOf({ CLAUDE_CLIENT_SECRET: "secret" }), null);
  });

  test("asks Claude for a verified ID token by PKCE, with the secret in the body", () => {
    const config = claudeSignInOf({
      CLAUDE_CLIENT_ID: "clid_test",
      CLAUDE_CLIENT_SECRET: "secret",
    });

    assert.equal(config?.discoveryUrl, `${CLAUDE_ISSUER}/.well-known/openid-configuration`);
    assert.equal(config?.requireIdTokenVerification, true);
    assert.equal(config?.pkce, true);
    assert.deepEqual(config?.tokenEndpointAuth, { method: "client_secret_post" });
    assert.deepEqual(config?.scopes, ["openid", "email", "profile"]);
  });

  test("refuses a Claude profile unless Claude verified an address that folds case one way", () => {
    assert.equal(refusalOf({ email: "Kai@Example.com", email_verified: true }), undefined);
    assert.equal(refusalOf({ email: "kai@example.com" }), "email_not_verified");
    assert.equal(
      refusalOf({ email: "kai@example.com", email_verified: "true" }),
      "email_not_verified",
    );
    assert.equal(
      refusalOf({ email: "\u212Aai@example.com", email_verified: true }),
      "email_not_verified",
    );
    assert.equal(refusalOf({ email_verified: true }), "email_not_verified");
    assert.equal(refusalOf(undefined), "email_not_verified");
  });

  test("leaves every other sign-in method alone", () => {
    assert.equal(
      refuseUnprovedClaudeEmail({ source: { action: "create-user", method: "email-otp" } }),
      undefined,
    );
    assert.equal(
      refuseUnprovedClaudeEmail({
        source: { action: "create-user", method: "oauth", oauth: { providerId: "github" } },
      }),
      undefined,
    );
  });

  test("is the app's user-info gate, with ChatGPT's beside it", () => {
    const options = authOptionsOf(
      parseEnv({ BETTER_AUTH_SECRET: "uicapsule-claude-sign-in-test-secret-0000" }),
    );

    for (const providerId of [CLAUDE_PROVIDER_ID, CHATGPT_PROVIDER_ID]) {
      const refusal = options.user.validateUserInfo({
        source: {
          action: "create-user",
          method: "oauth",
          oauth: { profile: { email: "kai@example.com" }, providerId },
        },
        user: { email: "kai@example.com" },
      });

      assert.equal(refusal?.error, "email_not_verified");
    }
  });

  test("keeps every other sign-in up when Claude's discovery document can't be read", async () => {
    const config = claudeSignInOf({
      CLAUDE_CLIENT_ID: "clid_test",
      CLAUDE_CLIENT_SECRET: "secret",
    });

    assert.ok(config);

    const auth = betterAuth({
      baseURL: BASE_URL,
      plugins: [
        genericOAuth({
          config: [
            { ...config, discoveryUrl: "http://127.0.0.1:9/.well-known/openid-configuration" },
          ],
        }),
      ],
      secret: randomBytes(32).toString("base64"),
    });

    const response = await auth.handler(new Request(`${BASE_URL}/api/auth/ok`));

    assert.equal(response.status, 200);
  });

  test("refuses a callback that doesn't name Claude's issuer, before it spends the code", async () => {
    for (const query of [
      "code=abc&state=xyz",
      `code=abc&state=xyz&iss=${encodeURIComponent("https://evil.example")}`,
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- each case is one request, read in turn
      const response = await returnFromClaude(query);

      assert.equal(response.status, 302);
      assert.equal(
        response.headers.get("location"),
        `${BASE_URL}/api/auth/error?error=issuer_mismatch`,
      );
    }
  });

  test("lets a callback with Claude's issuer through to better-auth's own checks", async () => {
    const response = await returnFromClaude(
      `code=abc&state=xyz&iss=${encodeURIComponent(CLAUDE_ISSUER)}`,
    );

    assert.equal(
      response.headers.get("location"),
      `${BASE_URL}/api/auth/error?error=state_mismatch`,
    );
  });
});
