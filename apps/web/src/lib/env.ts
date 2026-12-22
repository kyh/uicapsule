const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** True under `next dev`; Next inlines `NODE_ENV`, so this also holds in the browser bundle. */
export const isDevelopment = process.env.NODE_ENV === "development";

/** True in a production build or server. */
export const isProduction = process.env.NODE_ENV === "production";

// WARNING: the readers below stay functions: preview documents bundle preview-protocol.ts, and a module-level read of `process` throws there.
/** The public Blob store every media key resolves against. */
export const assetsUrl = () => text(process.env.NEXT_PUBLIC_ASSETS_URL);

/** The origin preview documents are served from, or undefined when they share the site's. */
export const previewUrl = () => text(process.env.NEXT_PUBLIC_PREVIEW_URL);

/** The browser-extension origins the API admits, comma-separated. */
export const extensionOrigins = () => text(process.env.EXTENSION_ORIGINS);

/** The token OpenAI's plugin portal looks for. */
export const openaiAppsChallenge = () => text(process.env.OPENAI_APPS_CHALLENGE);

/** Whether search sends component stills to the reranker. */
export const rerankImages = () => text(process.env.SEARCH_RERANK_IMAGES) === "true";

/** Whether the index sync embeds every component again, changed or not. */
export const rebuildSearch = () => text(process.env.SEARCH_REBUILD) === "true";

/** The AI Gateway key, or undefined when a Vercel OIDC token stands in for it. */
export const gatewayKey = () => text(process.env.AI_GATEWAY_API_KEY);

/** The deployment's OIDC token, outside a request. */
export const oidcToken = () => text(process.env.VERCEL_OIDC_TOKEN);

/** This server's own origin: the Vercel deployment, else local dev on PORT. */
export const serverOrigin = () => {
  const host = text(process.env.VERCEL_URL);

  return host === undefined
    ? `http://localhost:${text(process.env.PORT) ?? "3000"}`
    : `https://${host}`;
};
