import { getContext } from "@vercel/oidc";

import { gatewayKey, oidcToken, rerankImages } from "../env.ts";
import { createGateway } from "./providers.ts";

/** The Gateway client search and the index sync use, configured from the server environment. */
export const gateway = createGateway({
  fetch,
  rerankImages: rerankImages(),
  token: () =>
    [gatewayKey(), getContext().headers?.["x-vercel-oidc-token"], oidcToken()].find(Boolean) ?? "",
});
