import { getContext } from "@vercel/oidc";

import { gatewayApiKey, reranksImages, vercelOidcToken } from "../server/env.ts";
import { createGateway } from "./providers.ts";

/** The Gateway client search and the index sync use, configured from the server environment. */
export const gateway = createGateway({
  fetch,
  rerankImages: reranksImages(),
  token: () =>
    [gatewayApiKey(), getContext().headers?.["x-vercel-oidc-token"], vercelOidcToken()].find(
      Boolean,
    ) ?? "",
});
