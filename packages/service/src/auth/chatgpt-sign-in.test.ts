import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { describe, test } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { oauthClient } from "@repo/db/drizzle-schema-auth";
import { z } from "zod";

import { parseEnv } from "../env.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createAuth } from "./auth.ts";

const ORIGIN = "http://localhost:3000";
const MCP = `${ORIGIN}/mcp`;
const TOKEN_ENDPOINT = `${ORIGIN}/api/auth/oauth2/token`;
const CLIENT_ID = "https://chatgpt.com/oauth/client.json";
const JWKS_URI = "https://chatgpt.com/oauth/jwks.json";
const REDIRECT_URI = "https://chatgpt.com/connector_platform_oauth_redirect";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), alg: "RS256", kid: "stub", use: "sig" };

const chatGptDocument = {
  client_id: CLIENT_ID,
  client_name: "ChatGPT",
  client_uri: "https://chatgpt.com/",
  grant_types: [
    "authorization_code",
    "refresh_token",
    "urn:ietf:params:oauth:grant-type:jwt-bearer",
  ],
  jwks_uri: JWKS_URI,
  redirect_uris: [REDIRECT_URI],
  response_types: ["code"],
  token_endpoint_auth_method: "private_key_jwt",
  token_endpoint_auth_methods_supported: ["none", "private_key_jwt"],
  token_endpoint_auth_signing_alg: "RS256",
};

const signedOnlyDocument = {
  ...chatGptDocument,
  token_endpoint_auth_methods_supported: ["private_key_jwt"],
};

const authFor = (document: typeof chatGptDocument) =>
  createAuth(
    parseEnv({
      BETTER_AUTH_SECRET: "uicapsule-client-discovery-test-secret-0000",
      BETTER_AUTH_URL: ORIGIN,
    }),
    getDb(),
    {
      fetchClientMetadata: async (input) =>
        await Promise.resolve(
          Response.json(
            (input instanceof Request ? input.url : String(input)) === JWKS_URI
              ? { keys: [jwk] }
              : document,
          ),
        ),
    },
  );

type Auth = ReturnType<typeof authFor>;

const signIn = async (auth: Auth) => {
  const email = "person@example.com";
  const otp = await auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });

  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/email-otp`, {
      body: JSON.stringify({ email, otp }),
      headers: { "content-type": "application/json", origin: ORIGIN },
      method: "POST",
    }),
  );

  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
};

const redirectSchema = z.object({ url: z.string() });

const consentedCode = async (auth: Auth, cookie: string, consentUrl: string) => {
  const approved = await auth.handler(
    new Request(`${ORIGIN}/api/auth/oauth2/consent`, {
      body: JSON.stringify({
        accept: true,
        oauth_query: new URL(consentUrl, ORIGIN).search.slice(1),
      }),
      headers: { "content-type": "application/json", cookie, origin: ORIGIN },
      method: "POST",
    }),
  );

  const consented = redirectSchema.parse(await approved.json());

  return new URL(consented.url).searchParams.get("code") ?? "";
};

const approvedCode = async (auth: Auth, target: { resource?: string }) => {
  const cookie = await signIn(auth);
  const verifier = randomBytes(32).toString("base64url");
  const authorize = new URL(`${ORIGIN}/api/auth/oauth2/authorize`);

  authorize.search = new URLSearchParams({
    client_id: CLIENT_ID,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    redirect_uri: REDIRECT_URI,
    ...target,
    response_type: "code",
    scope: "openid offline_access",
    state: "state",
  }).toString();

  const authorized = await auth.handler(
    new Request(authorize, { headers: { accept: "application/json", cookie } }),
  );

  const { url } = redirectSchema.parse(await authorized.json());

  const code =
    new URL(url, ORIGIN).searchParams.get("code") ?? (await consentedCode(auth, cookie, url));

  return {
    client_id: CLIENT_ID,
    code,
    code_verifier: verifier,
    grant_type: "authorization_code",
    redirect_uri: REDIRECT_URI,
    ...target,
  };
};

const redeem = async (auth: Auth, body: Record<string, string>) => {
  const response = await auth.handler(
    new Request(TOKEN_ENDPOINT, { body: new URLSearchParams(body), method: "POST" }),
  );

  return {
    body: z
      .object({
        access_token: z.string().optional(),
        error: z.string().optional(),
        refresh_token: z.string().optional(),
      })
      .parse(await response.json()),
    status: response.status,
  };
};

const audienceOf = (token = "") =>
  z
    .object({ aud: z.union([z.string(), z.array(z.string())]).optional() })
    .parse(JSON.parse(Buffer.from(token.split(".")[1] ?? "e30", "base64url").toString())).aud;

const encode = (value: Record<string, number | string>) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

const signedAssertion = (key = privateKey) => {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", kid: "stub", typ: "JWT" });
  const claims = { aud: TOKEN_ENDPOINT, exp: now + 60, iat: now, iss: CLIENT_ID, sub: CLIENT_ID };
  const signed = `${header}.${encode({ ...claims, jti: randomUUID() })}`;

  return {
    client_assertion: `${signed}.${sign("sha256", Buffer.from(signed), key).toString("base64url")}`,
    client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
  };
};

describe("a client that signs in with its metadata document", () => {
  resetDatabaseBeforeEach();

  test("redeems and refreshes without a signature when its document lists `none`", async () => {
    const auth = authFor(chatGptDocument);
    const issued = await redeem(auth, await approvedCode(auth, { resource: MCP }));

    assert.equal(issued.status, 200, JSON.stringify(issued.body));
    assert.notEqual(issued.body.access_token, undefined);

    const refreshed = await redeem(auth, {
      client_id: CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: issued.body.refresh_token ?? "",
    });

    assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body));
  });

  test("gets a token for /mcp when it names no resource, and keeps it on refresh", async () => {
    const auth = authFor(chatGptDocument);
    const issued = await redeem(auth, await approvedCode(auth, {}));

    assert.equal(issued.status, 200, JSON.stringify(issued.body));
    assert.ok([audienceOf(issued.body.access_token)].flat().includes(MCP));

    const refreshed = await redeem(auth, {
      client_id: CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: issued.body.refresh_token ?? "",
    });

    assert.ok([audienceOf(refreshed.body.access_token)].flat().includes(MCP));
  });

  test("redeems unsigned when it was first stored as a client that signs", async () => {
    await approvedCode(authFor(signedOnlyDocument), { resource: MCP });

    const [stored] = await getDb().select().from(oauthClient);

    assert.equal(stored?.tokenEndpointAuthMethod, "private_key_jwt");

    const auth = authFor(chatGptDocument);
    const issued = await redeem(auth, await approvedCode(auth, { resource: MCP }));

    assert.equal(issued.status, 200, JSON.stringify(issued.body));
  });

  test("redeems on another instance than the one that approved it", async () => {
    const code = await approvedCode(authFor(chatGptDocument), { resource: MCP });
    const issued = await redeem(authFor(chatGptDocument), code);

    assert.equal(issued.status, 200, JSON.stringify(issued.body));
  });

  test("redeems with a signature", async () => {
    const auth = authFor(chatGptDocument);

    const issued = await redeem(auth, {
      ...(await approvedCode(auth, { resource: MCP })),
      ...signedAssertion(),
    });

    assert.equal(issued.status, 200, JSON.stringify(issued.body));
  });

  test("is refused on another key's signature", async () => {
    const auth = authFor(chatGptDocument);
    const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;

    const issued = await redeem(auth, {
      ...(await approvedCode(auth, { resource: MCP })),
      ...signedAssertion(other),
    });

    assert.equal(issued.status, 401);
    assert.equal(issued.body.error, "invalid_client");
  });

  test("is refused without a signature when its document lists only `private_key_jwt`", async (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    const auth = authFor(signedOnlyDocument);
    const code = await approvedCode(auth, { resource: MCP });
    const issued = await redeem(auth, code);

    assert.equal(issued.status, 400);
    assert.equal(issued.body.error, "invalid_client");

    const logged = warn.mock.calls.flatMap((call) => call.arguments.map(String)).join("\n");

    assert.match(logged, /token refused.*cannot use none/u);
    assert.ok(!logged.includes(code.code));
    assert.ok(!logged.includes(code.code_verifier));
  });

  test("is refused without the verifier its code was asked for with", async () => {
    const auth = authFor(chatGptDocument);
    const { code_verifier: _verifier, ...unproved } = await approvedCode(auth, { resource: MCP });
    const issued = await redeem(auth, unproved);

    assert.equal(issued.status, 400);
    assert.equal(issued.body.access_token, undefined);
  });
});
