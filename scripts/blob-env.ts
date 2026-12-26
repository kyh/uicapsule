import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseEnv } from "node:util";

type Env = Record<string, string | undefined>;

const repoRoot = path.resolve(import.meta.dirname, "..");
const proxiedBlobApi = "https://blob.vercel-storage.com";

const filled = (value: string | undefined) => (value === "" ? undefined : value);

const contentTypes = new Map([
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".json", "application/json"],
  [".mp4", "video/mp4"],
  [".png", "image/png"],
  [".txt", "text/plain"],
  [".webm", "video/webm"],
  [".webp", "image/webp"],
]);

/** `cloud` in a Claude Code cloud session, whose network proxy supplies the real Blob token. */
export const blobHost = (env: Env) => (env.CLAUDE_CODE_REMOTE === "true" ? "cloud" : "local");

/** The store token: the environment first, then `.env.local`. In the cloud, a placeholder. */
export const blobToken = async (env: Env) => {
  if (blobHost(env) === "cloud") {
    const token = filled(env.BLOB_READ_WRITE_TOKEN);

    if (token === undefined || filled(env.VERCEL_BLOB_API_URL) !== proxiedBlobApi) {
      throw new Error(
        `Cloud session without the Blob setup: BLOB_READ_WRITE_TOKEN and VERCEL_BLOB_API_URL=${proxiedBlobApi} come from .claude/hooks/cloud-session.sh, or from .env in a session on several repos`,
      );
    }

    return token;
  }

  const token =
    filled(env.BLOB_READ_WRITE_TOKEN) ??
    filled(
      parseEnv(await readFile(path.join(repoRoot, ".env.local"), "utf-8").catch(() => ""))
        .BLOB_READ_WRITE_TOKEN,
    );

  if (token === undefined) {
    throw new Error("BLOB_READ_WRITE_TOKEN is unset and missing from .env.local");
  }

  return token;
};

/** What a refused Blob call means where it ran. */
export const accessHint = (env: Env) =>
  blobHost(env) === "cloud"
    ? `Blob refused the placeholder token: the cloud environment's network secret for ${new URL(proxiedBlobApi).host} is missing or wrong`
    : "Blob refused the token: BLOB_READ_WRITE_TOKEN in the environment or .env.local is wrong or revoked";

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
