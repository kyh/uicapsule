import { env } from "../env.ts";

/** How a call reaches GitHub: the token it files with, and the `fetch` it sends through. */
export interface GitHubAccess {
  readonly send?: typeof fetch;
  readonly token: string | undefined;
}

export const githubAccessFromEnv: GitHubAccess = { token: env.GITHUB_ISSUES_TOKEN };
