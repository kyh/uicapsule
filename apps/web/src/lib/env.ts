const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** True under `next dev`; Next inlines `NODE_ENV`, so this also holds in the browser bundle. */
export const isDevelopment = process.env.NODE_ENV === "development";

/** True in a production build or server. */
export const isProduction = process.env.NODE_ENV === "production";

// WARNING: the readers below stay functions: preview documents bundle preview-protocol.ts, and a module-level read of `process` throws there.
/** The origin a server render calls: this deployment on Vercel, else the local server on PORT. */
export const serverRenderOrigin = () => {
  const host = text(process.env.VERCEL_URL);

  return host === undefined
    ? `http://localhost:${text(process.env.PORT) ?? "3000"}`
    : `https://${host}`;
};

/** The commit of ours this deployment was built from, or undefined off Vercel. */
export const siteCommit = () => text(process.env.VERCEL_GIT_COMMIT_SHA);

/** Public origin of the assets store, or undefined when unset or blank. Next inlines it. */
export const publicAssetsUrl = () => text(process.env.NEXT_PUBLIC_ASSETS_URL);

/** Origin that serves previews, or undefined for the site's own. Next inlines it. */
export const publicPreviewUrl = () => text(process.env.NEXT_PUBLIC_PREVIEW_URL);
