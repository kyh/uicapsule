import { getContext } from "@vercel/oidc";

import { createGateway } from "./providers.ts";

/** The Gateway client search and the index sync use, configured from the server environment. */
export const gateway = createGateway({
  fetch,
  rerankImages: process.env.SEARCH_RERANK_IMAGES === "true",
  token: () =>
    [
      process.env.AI_GATEWAY_API_KEY,
      getContext().headers?.["x-vercel-oidc-token"],
      process.env.VERCEL_OIDC_TOKEN,
    ].find(Boolean) ?? "",
});
