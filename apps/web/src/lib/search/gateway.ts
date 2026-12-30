import { gatewayToken } from "@repo/service/search/embed";

import { reranksImages } from "../server/env.ts";
import { createGateway } from "./providers.ts";

/** The Gateway client search and the index sync use, configured from the server environment. */
export const gateway = createGateway({
  fetch,
  rerankImages: reranksImages(),
  token: gatewayToken,
});
