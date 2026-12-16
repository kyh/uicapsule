import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, describe, test } from "node:test";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { getDb } from "@repo/db/drizzle-client";
import { account, user } from "@repo/db/drizzle-schema-auth";
import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins";
import { z } from "zod";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { CLAUDE_PROVIDER_ID, claudeSignInOf, refuseUnprovedClaudeEmail } from "./claude-sign-in.ts";

const BASE_URL = "http://localhost:3000";
const CLIENT_ID = "clid_test";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), alg: "RS256", kid: "stub", use: "sig" };

interface IdTokenClaims {
  aud: string;
  email: string;
  email_verified?: boolean;
  exp: number;
  iat: number;
  iss: string;
  nonce: string | null;
  sub: string;
}

interface PendingToken {
  claims: IdTokenClaims | undefined;
}

const encode = (json: string) => Buffer.from(json).toString("base64url");

const signIdToken = (claims: IdTokenClaims | undefined) => {
  const header = encode(JSON.stringify({ alg: "RS256", kid: "stub", typ: "JWT" }));
  const signed = `${header}.${encode(JSON.stringify(claims))}`;

  return `${signed}.${sign("sha256", Buffer.from(signed), privateKey).toString("base64url")}`;
};

const pending: PendingToken = { claims: undefined };

const provider = createServer((request, response) => {
  const { host } = request.headers;
  const issuer = `http://${host ?? ""}`;

  const send = (json: string) => {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(json);
  };

  if (request.url === "/.well-known/openid-configuration") {
    send(
      JSON.stringify({
        authorization_endpoint: `${issuer}/authorize`,
        id_token_signing_alg_values_supported: ["RS256"],
        issuer,
        jwks_uri: `${issuer}/jwks`,
        token_endpoint: `${issuer}/token`,
      }),
    );
  } else if (request.url === "/jwks") {
    send(JSON.stringify({ keys: [jwk] }));
  } else if (request.url === "/token") {
    send(
      JSON.stringify({
        access_token: "stub-access-token",
        expires_in: 3600,
        id_token: signIdToken(pending.claims),
        token_type: "Bearer",
      }),
    );
  } else {
    response.writeHead(404).end();
  }
});

const issuerOf = () =>
  `http://127.0.0.1:${z.object({ port: z.number() }).parse(provider.address()).port}`;

const authWithStubClaude = () => {
  const config = claudeSignInOf({ CLAUDE_CLIENT_ID: CLIENT_ID, CLAUDE_CLIENT_SECRET: "secret" });

  assert.ok(config);

  return betterAuth({
    baseURL: BASE_URL,
    database: drizzleAdapter(getDb(), { provider: "sqlite" }),
    plugins: [
      genericOAuth({
        config: [{ ...config, discoveryUrl: `${issuerOf()}/.well-known/openid-configuration` }],
      }),
    ],
    secret: randomBytes(32).toString("base64"),
    user: { validateUserInfo: refuseUnprovedClaudeEmail },
  });
};

const signInWithClaude = async (claims: { email: string; email_verified?: boolean }) => {
  const auth = authWithStubClaude();

  const start = await auth.handler(
    new Request(`${BASE_URL}/api/auth/sign-in/social`, {
      body: JSON.stringify({
        callbackURL: "/signed-in",
        errorCallbackURL: "/refused",
        provider: CLAUDE_PROVIDER_ID,
      }),
      headers: { "content-type": "application/json", origin: BASE_URL },
      method: "POST",
    }),
  );

  const { url } = z.object({ url: z.url() }).parse(await start.json());
  const authorize = new URL(url);
  const now = Math.floor(Date.now() / 1000);

  pending.claims = {
    aud: CLIENT_ID,
    exp: now + 300,
    iat: now,
    iss: issuerOf(),
    nonce: authorize.searchParams.get("nonce"),
    sub: "claude-user-1",
    ...claims,
  };

  const callback = await auth.handler(
    new Request(
      `${BASE_URL}/api/auth/callback/${CLAUDE_PROVIDER_ID}?code=stub-code&state=${authorize.searchParams.get("state") ?? ""}`,
      {
        headers: {
          cookie: start.headers
            .getSetCookie()
            .map((cookie) => cookie.split(";")[0])
            .join("; "),
        },
      },
    ),
  );

  assert.equal(callback.status, 302);

  return new URL(callback.headers.get("location") ?? "", BASE_URL);
};

describe("a sign-in with Claude, through better-auth's callback", () => {
  resetDatabaseBeforeEach();

  before(async () => {
    await once(provider.listen(0, "127.0.0.1"), "listening");
  });

  after(() => {
    provider.close();
  });

  test("signs in on an address Claude verified", async () => {
    const landed = await signInWithClaude({ email: "kai@example.com", email_verified: true });

    const users = await getDb().select().from(user);
    const accounts = await getDb().select().from(account);

    assert.equal(landed.pathname, "/signed-in");
    assert.equal(users.length, 1);
    assert.equal(accounts.length, 1);
  });

  for (const [why, claims] of [
    ["unverified", { email: "kai@example.com", email_verified: false }],
    ["with no verification claim", { email: "kai@example.com" }],
    ["verified but not ASCII", { email: "Kai@example.com", email_verified: true }],
  ] as const) {
    test(`refuses an address ${why}, and stores no user or account`, async () => {
      const landed = await signInWithClaude(claims);

      assert.equal(landed.pathname, "/refused");
      assert.equal(landed.searchParams.get("error"), "email_not_verified");
      assert.deepEqual(await getDb().select().from(user), []);
      assert.deepEqual(await getDb().select().from(account), []);
    });
  }
});
