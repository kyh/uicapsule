import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractClient } from "@repo/contract";

/**
 * The service's API as the signed-in user. The session cookie rides along because the extension
 * holds host permission for the service, which also lets Chrome send it as same-site.
 */
export const clientFor = (serviceUrl: string) => {
  const client: ContractClient = createORPCClient(
    new RPCLink({
      fetch: async (request, init) => await fetch(request, { ...init, credentials: "include" }),
      origin: serviceUrl,
      url: "/api/orpc",
    }),
  );

  return client;
};
