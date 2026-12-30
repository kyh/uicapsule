import "server-only";
import { createCimdClientDiscovery } from "@better-auth/cimd";
import type { ClientDiscovery, ClientMetadataResourceFetch } from "@better-auth/oauth-provider";
import { extendOAuthProvider } from "@better-auth/oauth-provider";
import type { BetterAuthPlugin } from "better-auth";
import { isAPIError } from "better-auth/api";
import { z } from "zod";

const TOKEN_PATH = "/oauth2/token";
const MAX_REMEMBERED_CLIENTS = 1000;

const metadataDocumentSchema = z.object({
  token_endpoint_auth_methods_supported: z.array(z.string()),
});

const unsignedTokenRequestSchema = z.object({
  client_assertion: z.undefined().optional(),
  client_assertion_type: z.undefined().optional(),
  client_secret: z.undefined().optional(),
  grant_type: z.enum(["authorization_code", "refresh_token"]),
});

const listsUnsigned = (document: string) => {
  try {
    return metadataDocumentSchema
      .parse(JSON.parse(document))
      .token_endpoint_auth_methods_supported.includes("none");
  } catch {
    return false;
  }
};

const unsignedClients = () => {
  const clientIds = new Set<string>();

  const remember = (clientId: string, allowed: boolean) => {
    clientIds.delete(clientId);

    if (allowed) {
      clientIds.add(clientId);
    }

    for (const oldest of clientIds) {
      if (clientIds.size <= MAX_REMEMBERED_CLIENTS) {
        break;
      }

      clientIds.delete(oldest);
    }
  };

  return {
    noteWhileRead: (url: string, response: Response) => {
      if (response.status !== 200 || response.body === null) {
        return response;
      }

      const decoder = new TextDecoder();
      let document = "";

      const body = response.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          flush: () => {
            remember(url, listsUnsigned(document + decoder.decode()));
          },
          transform: (chunk, controller) => {
            document += decoder.decode(chunk, { stream: true });
            controller.enqueue(chunk);
          },
        }),
      );

      return new Response(body, { headers: response.headers, status: response.status });
    },
    take: (clientId: string) => {
      const allowed = clientIds.has(clientId);

      if (allowed) {
        remember(clientId, true);
      }

      return allowed;
    },
  };
};

const clientDiscoveryOf = (fetchClientMetadata: ClientMetadataResourceFetch) => {
  const unsigned = unsignedClients();

  const discovery = createCimdClientDiscovery({
    fetchClientMetadataResource: async (input, init) => {
      const response = await fetchClientMetadata(input, init);

      return response.redirected
        ? response
        : unsigned.noteWhileRead(input instanceof Request ? input.url : String(input), response);
    },
    metadataProfile: "mcp-2026-07-28",
  });

  return {
    ...discovery,
    resolve: async (ctx, clientId, existing) => {
      const client = await discovery.resolve(ctx, clientId, existing);

      const isUnsigned =
        ctx.path === TOKEN_PATH &&
        ctx.request?.headers.has("authorization") === false &&
        unsignedTokenRequestSchema.safeParse(ctx.body).success;

      return client !== null && unsigned.take(clientId) && isUnsigned
        ? { ...client, tokenEndpointAuthMethod: "none" }
        : client;
    },
  } satisfies ClientDiscovery;
};

/**
 * `@better-auth/cimd`'s client discovery, which also reads `token_endpoint_auth_methods_supported`.
 *
 * ChatGPT's document names `private_key_jwt` as its method and lists `none` beside it, and it asks
 * both ways: its plugin dashboard with PKCE alone, live ChatGPT with a signature. better-auth holds a client to the one method it names, and refuses an unsigned
 * exchange. A token request with no credential, from a
 * client whose document lists `none`, is answered as a public client's: PKCE is still required, a
 * signature that is sent is still checked, and the stored client keeps its method.
 */
export const clientDiscovery = (fetchClientMetadata: ClientMetadataResourceFetch) => {
  const extension = { clientDiscovery: clientDiscoveryOf(fetchClientMetadata) };

  return {
    id: "client-discovery",
    init: (ctx) => {
      extendOAuthProvider(ctx, extension);
    },
  } satisfies BetterAuthPlugin;
};

const refusalSchema = z.object({ error: z.string(), error_description: z.string().optional() });

const tokenRequestSchema = z.object({
  client_id: z.string().optional(),
  grant_type: z.string().optional(),
});

/**
 * Logs why a token request was refused: the client only shows its person that sign-in failed.
 * Never logs the request's code, verifier, token or signature.
 */
export const logRefusedToken = (ctx: {
  body?: unknown;
  context: { returned?: unknown };
  path?: string;
}) => {
  const { returned } = ctx.context;

  if (ctx.path !== TOKEN_PATH || !isAPIError(returned)) {
    return;
  }

  const refusal = refusalSchema.safeParse(returned.body).data;
  const request = tokenRequestSchema.safeParse(ctx.body).data;

  console.warn(
    `[oauth] token refused: ${JSON.stringify({
      client: request?.client_id?.slice(0, 200),
      error: refusal?.error,
      grant: request?.grant_type?.slice(0, 100),
      reason: refusal?.error_description,
      status: returned.statusCode,
    })}`,
  );
};
