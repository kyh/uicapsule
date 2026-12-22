import { publicAssetsUrl } from "./env.ts";

const assetsUrl = publicAssetsUrl();

if (assetsUrl === undefined) {
  throw new Error(
    "NEXT_PUBLIC_ASSETS_URL is unset — copy .env.example to .env (see AGENTS.md). It must " +
      "also be listed in turbo.json globalEnv or turbo's strict env mode strips it.",
  );
}

/** Public URL of a key in the `uicapsule-assets` Vercel Blob store. */
export const assetUrl = (key: string) => `${assetsUrl}/${key}`;

/** Origin every asset URL is served from, for allow-lists such as a CSP. */
export const assetsOrigin = new URL(assetsUrl).origin;

type CoverType = "image" | "video";

export interface Cover {
  type: CoverType;
  url: string;
}

const VIDEO_EXTENSIONS = new Set(["mp4", "webm"]);

/** A meta.json `cover` key resolved to what the gallery card renders. */
export const resolveCover = (key: string | undefined) =>
  key === undefined || key === ""
    ? undefined
    : ({
        type: VIDEO_EXTENSIONS.has(key.slice(key.lastIndexOf(".") + 1)) ? "video" : "image",
        url: assetUrl(key),
      } satisfies Cover);
