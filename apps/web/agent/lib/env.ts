import { z } from "zod";

const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

const appEnvSchema = z.object({
  GITHUB_APP_ID: z.string().min(1),
  GITHUB_APP_PRIVATE_KEY: z.string().min(1),
});

/** The GitHub App's credentials; throws when the deployment lacks them. */
export const githubAppEnv = () =>
  appEnvSchema.parse({
    GITHUB_APP_ID: text(process.env.GITHUB_APP_ID),
    GITHUB_APP_PRIVATE_KEY: text(process.env.GITHUB_APP_PRIVATE_KEY),
  });

/** The GitHub App's name, which its mentions and checks carry. */
export const githubAppSlug = () => text(process.env.GITHUB_APP_SLUG);

/** The token that uploads videos to GitHub's attachment store. */
export const githubIssuesToken = () => text(process.env.GITHUB_ISSUES_TOKEN);

/** The Blob store's token, blank when unset. */
export const blobToken = () => text(process.env.BLOB_READ_WRITE_TOKEN) ?? "";

/** The public Blob store media keys resolve against, blank when unset. */
export const assetsUrl = () => text(process.env.NEXT_PUBLIC_ASSETS_URL) ?? "";
