import { sessionMayHoldCredentials } from "@repo/service/agent-build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

import { blobAccess } from "../lib/blob-access.ts";
import { blobReadWriteToken } from "../lib/env.ts";
import { githubNetworkPolicy, mintRepositoryToken } from "../lib/github-app.ts";
import { environment } from "../sandbox.ts";

export default defineTool({
  description:
    "Give git and gh in the sandbox fresh access to kyh/uicapsule (contents, issues and pull requests, about one hour). Call it before the first push, gh command or GitHub API call, and again whenever one fails with 401 or 403. Refused in a session building an `account` reference, which never pushes.",
  inputSchema: z.object({}),
  label: { start: () => "Refresh GitHub access", complete: () => "Refreshed GitHub access" },
  async execute(_input, ctx) {
    if (!(await sessionMayHoldCredentials(ctx.session.id))) {
      throw new Error(
        "This session builds a reference into its owner's account: it never pushes to GitHub.",
      );
    }

    const { expiresAt, token } = await mintRepositoryToken();
    const sandbox = await ctx.getSandbox(environment);

    await sandbox.setNetworkPolicy(githubNetworkPolicy(token, blobAccess(blobReadWriteToken())));

    return { expiresAt, repository: "kyh/uicapsule" };
  },
});
