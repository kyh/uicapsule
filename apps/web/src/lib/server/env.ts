const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The browser-extension origins let through to oRPC and search, comma-separated. */
export const listedExtensionOrigins = () => text(process.env.EXTENSION_ORIGINS);

/** The token OpenAI's plugin portal checks for, or undefined when unset or blank. */
export const openaiAppsChallenge = () => text(process.env.OPENAI_APPS_CHALLENGE);

/** The AI Gateway key, or undefined where a deployment signs in with OIDC instead. */
export const gatewayApiKey = () => text(process.env.AI_GATEWAY_API_KEY);

/** The deployment's own OIDC token, or undefined outside Vercel. */
export const vercelOidcToken = () => text(process.env.VERCEL_OIDC_TOKEN);

/** Whether search reranks on cover images as well as text. */
export const reranksImages = () => text(process.env.SEARCH_RERANK_IMAGES) === "true";

/** Whether the index sync rebuilds every component, changed or not. */
export const rebuildsSearch = () => text(process.env.SEARCH_REBUILD) === "true";
