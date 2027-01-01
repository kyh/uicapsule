import { readFile } from "node:fs/promises";
import path from "node:path";

type Env = Record<string, string | undefined>;

const repoRoot = path.resolve(import.meta.dirname, "..");

const filled = (value: string | undefined) => (value === "" ? undefined : value);

const contentTypes = new Map([
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript"],
  [".json", "application/json"],
  [".md", "text/markdown"],
  [".mp3", "audio/mpeg"],
  [".mp4", "video/mp4"],
  [".png", "image/png"],
  [".txt", "text/plain"],
  [".wav", "audio/wav"],
  [".webm", "video/webm"],
  [".webp", "image/webp"],
]);

/** The public origin keys resolve against: the environment first, then `.env.example`. */
export const assetsUrl = async (env: Env) => {
  const url = filled(env.NEXT_PUBLIC_ASSETS_URL);

  if (url !== undefined) {
    return url;
  }

  const example = await readFile(path.join(repoRoot, ".env.example"), "utf-8");
  const match = /^NEXT_PUBLIC_ASSETS_URL="?(?<url>[^"\n]+)"?/mu.exec(example);
  const fallback = filled(match?.groups?.url);

  if (fallback === undefined) {
    throw new Error("NEXT_PUBLIC_ASSETS_URL is unset and missing from .env.example");
  }

  return fallback;
};

/** The content type Blob stores for a file, from its extension. */
export const contentTypeFor = (file: string) => {
  const extension = path.extname(file).toLowerCase();
  const type = contentTypes.get(extension);

  if (type === undefined) {
    throw new Error(`No content type for "${extension}" files; add it to scripts/blob-env.ts`);
  }

  return type;
};
