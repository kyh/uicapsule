import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import pluginMcp from "../apps/openai-plugin/mcp.json" with { type: "json" };

const REDIRECT_URI = "http://127.0.0.1:33418/callback";

const SCOPE = "openid offline_access";

const deadline = () => AbortSignal.timeout(15_000);

const searchResult = z.object({
  result: z.object({ structuredContent: z.object({ signedIn: z.boolean() }) }),
});

const accountResult = z.object({
  result: z.object({
    structuredContent: z.object({
      account: z.object({
        builds: z.object({
          left: z.number(),
          perMonth: z.number(),
          resetsAt: z.coerce.date(),
        }),
        username: z.string().nullable(),
      }),
    }),
  }),
});

const signInResult = z.object({
  result: z.object({
    _meta: z.object({ "mcp/www_authenticate": z.tuple([z.string()], z.string()) }),
    isError: z.literal(true),
  }),
});

const resourceMetadata = z.object({
  authorization_servers: z.tuple([z.url()], z.url()),
  resource: z.url(),
});

const serverMetadata = z.object({
  authorization_endpoint: z.url(),
  client_id_metadata_document_supported: z.literal(true),
  registration_endpoint: z.url(),
  token_endpoint: z.url(),
});

const oauthRedirect = z.object({ url: z.string() });

const readJson = async <T>(schema: z.ZodType<T>, response: Response) => {
  const body = await response.text();

  if (!response.ok) {
    throw new Error(`${response.url} answered HTTP ${response.status}: ${body.slice(0, 400)}`);
  }

  return schema.parse(JSON.parse(body));
};

const readRpc = async <T>(schema: z.ZodType<T>, response: Response) => {
  const body = await response.text();
  const event = body.split("\n").find((line) => line.startsWith("data:"));

  return schema.parse(JSON.parse(event === undefined ? body : event.slice("data:".length)));
};

const searchUi = async (
  baseUrl: string,
  args: { limit: number; mineOnly?: boolean },
  token?: string,
) => {
  const headers = new Headers({
    accept: "application/json, text/event-stream",
    "content-type": "application/json",
    "mcp-protocol-version": "2025-11-25",
  });

  if (token !== undefined) {
    headers.set("authorization", `Bearer ${token}`);
  }

  return await fetch(`${baseUrl}/mcp`, {
    body: JSON.stringify({
      id: 1,
      jsonrpc: "2.0",
      method: "tools/call",
      params: { arguments: args, name: "search_ui" },
    }),
    headers,
    method: "POST",
    signal: deadline(),
  });
};

/** Calls `search_ui` and answers whether the server saw an account behind the call. */
export const searchSignedIn = async (
  baseUrl: string,
  args: { limit: number; mineOnly?: boolean },
  token?: string,
) => {
  const response = await searchUi(baseUrl, args, token);

  if (response.status !== 200) {
    throw new Error(`search_ui answered HTTP ${response.status}`);
  }

  const { result } = await readRpc(searchResult, response);

  return result.structuredContent.signedIn;
};

/** The account `search_ui` answers for a token: its username and UICapsule agent builds left. */
export const searchedAccount = async (baseUrl: string, token: string) => {
  const response = await searchUi(baseUrl, { limit: 1, mineOnly: true }, token);

  const { result } = await readRpc(accountResult, response);

  return result.structuredContent.account;
};

/** Makes an anonymous account call and follows its 401 to the OAuth server, as a client does. */
export const discoverSignIn = async (baseUrl: string) => {
  const response = await searchUi(baseUrl, { limit: 1, mineOnly: true });

  if (response.status !== 401) {
    throw new Error(`an anonymous account call answered HTTP ${response.status}, not 401`);
  }

  const challenge = response.headers.get("www-authenticate") ?? "";
  const metadataUrl = /resource_metadata="(?<url>[^"]+)"/u.exec(challenge)?.groups?.url;

  if (metadataUrl === undefined) {
    throw new Error(`the 401 names no resource_metadata: "${challenge}"`);
  }

  const { result } = await readRpc(signInResult, response);
  const [repeated] = result._meta["mcp/www_authenticate"];

  if (!repeated.includes(metadataUrl) || !repeated.includes("error_description=")) {
    throw new Error(`the 401's body does not repeat its challenge: "${repeated}"`);
  }

  const { authorization_servers: servers, resource } = await readJson(
    resourceMetadata,
    await fetch(metadataUrl, { signal: deadline() }),
  );

  const issuer = new URL(servers[0]);

  const server = await readJson(
    serverMetadata,
    await fetch(
      new URL(`/.well-known/oauth-authorization-server${issuer.pathname}`, issuer.origin),
      { signal: deadline() },
    ),
  );

  const declared = pluginMcp.mcpServers.uicapsule.extensions["com.openai"].auth;

  for (const [served, inPlugin] of [
    [server.authorization_endpoint, declared.authorizationUrl],
    [server.token_endpoint, declared.tokenUrl],
  ] as const) {
    if (new URL(served).pathname !== new URL(inPlugin).pathname) {
      throw new Error(`apps/openai-plugin/mcp.json declares ${inPlugin}; the server has ${served}`);
    }
  }

  return { ...server, resource };
};

type OAuthServer = Awaited<ReturnType<typeof discoverSignIn>>;

/** Registers a client and builds the authorization request a person's browser opens. */
export const requestAuthorization = async (server: OAuthServer, clientName: string) => {
  const { client_id: clientId } = await readJson(
    z.object({ client_id: z.string() }),
    await fetch(server.registration_endpoint, {
      body: JSON.stringify({
        client_name: clientName,
        redirect_uris: [REDIRECT_URI],
        token_endpoint_auth_method: "none",
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
      signal: deadline(),
    }),
  );

  const verifier = randomBytes(32).toString("base64url");
  const state = randomBytes(16).toString("base64url");
  const url = new URL(server.authorization_endpoint);

  url.search = new URLSearchParams({
    client_id: clientId,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    redirect_uri: REDIRECT_URI,
    resource: server.resource,
    response_type: "code",
    scope: SCOPE,
    state,
  }).toString();

  return { clientId, redirectUri: REDIRECT_URI, state, url: url.toString(), verifier };
};

/** Trades the code consent handed back, in the URL it sent the browser to, for an access token. */
export const redeemCode = async (
  server: OAuthServer,
  request: Awaited<ReturnType<typeof requestAuthorization>>,
  returnUrl: string,
) => {
  const granted = new URL(returnUrl).searchParams;
  const code = granted.get("code");

  if (code === null || granted.get("state") !== request.state) {
    throw new Error("consent returned no code for this request");
  }

  const { access_token: token } = await readJson(
    z.object({ access_token: z.string(), refresh_token: z.string() }),
    await fetch(server.token_endpoint, {
      body: new URLSearchParams({
        client_id: request.clientId,
        code,
        code_verifier: request.verifier,
        grant_type: "authorization_code",
        redirect_uri: request.redirectUri,
        resource: server.resource,
      }),
      method: "POST",
      signal: deadline(),
    }),
  );

  return token;
};

/** Registers a client and runs authorization code + PKCE, consent included, to an access token. */
export const authorizeClient = async (baseUrl: string, cookie: string, server: OAuthServer) => {
  const request = await requestAuthorization(server, "Smoke test");

  const { url: consent } = await readJson(
    oauthRedirect,
    await fetch(request.url, {
      headers: { accept: "application/json", cookie },
      redirect: "manual",
      signal: deadline(),
    }),
  );

  const consentUrl = new URL(consent, baseUrl);

  if (consentUrl.pathname !== "/auth/consent") {
    throw new Error(`authorize sent a signed-in account to ${consentUrl.pathname}, not consent`);
  }

  const { url: returnUrl } = await readJson(
    oauthRedirect,
    await fetch(`${baseUrl}/api/auth/oauth2/consent`, {
      body: JSON.stringify({ accept: true, oauth_query: consentUrl.search.slice(1) }),
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      method: "POST",
      signal: deadline(),
    }),
  );

  return await redeemCode(server, request, returnUrl);
};
