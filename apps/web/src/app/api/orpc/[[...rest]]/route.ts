import { revalidateFeatured } from "#/lib/content/content-data.ts";

import { rpcHandler } from "./rpc-handler.ts";

const handleRequest = rpcHandler(revalidateFeatured);

export { handleRequest as GET, handleRequest as POST };
