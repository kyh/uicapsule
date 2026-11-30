import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractClient } from "@repo/contract";
import { z } from "zod";

const uploadErrorSchema = z.object({ error: z.string() });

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

/** PUTs one file to a signed upload URL, which carries its own authorization. */
export const putFile = async (url: string, file: File) => {
  const response = await fetch(url, {
    body: file,
    credentials: "omit",
    headers: { "content-type": file.type },
    method: "PUT",
  });

  if (!response.ok) {
    const body = uploadErrorSchema.safeParse(await response.json().catch(() => null));

    throw new Error(body.success ? body.data.error : `Upload failed (${response.status}).`);
  }
};
