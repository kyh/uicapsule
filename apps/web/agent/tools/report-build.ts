import { agentReport } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Record how the build ended. For a `pull-request` capture, call it with the pull request URL once the PR is open. For either target, call it with an error when the capture can't be built (too vague, broken files), naming what's missing. Not needed after publish-build.",
  inputSchema: z.object({
    captureId: z.string().regex(/^[a-f0-9]{16}$/u),
    result: z.discriminatedUnion("status", [
      z.object({
        pullRequestUrl: z.url().startsWith("https://github.com/kyh/uicapsule/pull/"),
        status: z.literal("built"),
      }),
      z.object({ error: z.string().min(1).max(500), status: z.literal("failed") }),
    ]),
  }),
  async execute(input, ctx) {
    return await agentReport(ctx.session.id, input.captureId, input.result);
  },
});
