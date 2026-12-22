import { z } from "zod";

const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

const githubAppSchema = z.object({ GITHUB_APP_ID: z.string(), GITHUB_APP_PRIVATE_KEY: z.string() });

/** The GitHub App the builder acts as. Throws when its id or its private key is unset or blank. */
export const githubApp = () =>
  githubAppSchema.parse({
    GITHUB_APP_ID: text(process.env.GITHUB_APP_ID),
    GITHUB_APP_PRIVATE_KEY: text(process.env.GITHUB_APP_PRIVATE_KEY),
  });

/** The App's slug, which names its bot, or undefined when unset or blank. */
export const githubAppSlug = () => text(process.env.GITHUB_APP_SLUG);

/** The token videos upload to GitHub with, or undefined when unset or blank. */
export const githubIssuesToken = () => text(process.env.GITHUB_ISSUES_TOKEN);

/** The assets store's read-write token, or "" when unset, which `blobAccess` reads as no access. */
export const blobReadWriteToken = () => text(process.env.BLOB_READ_WRITE_TOKEN) ?? "";

/** The assets store's public origin, or "" when unset. */
export const assetsUrl = () => text(process.env.NEXT_PUBLIC_ASSETS_URL) ?? "";
