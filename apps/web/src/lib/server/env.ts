const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The browser-extension origins let through to oRPC and search, comma-separated. */
export const listedExtensionOrigins = () => text(process.env.EXTENSION_ORIGINS);

/** The token OpenAI's plugin portal checks for, or undefined when unset or blank. */
export const openaiAppsChallenge = () => text(process.env.OPENAI_APPS_CHALLENGE);

/** Whether search reranks on cover images as well as text. */
export const reranksImages = () => text(process.env.SEARCH_RERANK_IMAGES) === "true";

/** Whether the index sync rebuilds every component, changed or not. */
export const rebuildsSearch = () => text(process.env.SEARCH_REBUILD) === "true";
