import { bareReferenceIdSchema } from "@repo/contract/reference/reference-schema";
import { agentRecordPullRequest } from "@repo/service/agent-build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "For a `repository` reference only (an admin's): record the pull request you opened for it, which marks this build ready and links the pull request from the reference. This ends the build; reply with the pull request URL.",
  inputSchema: z.object({
    referenceId: bareReferenceIdSchema,
    url: z.url().describe("The pull request's URL, https://github.com/kyh/uicapsule/pull/<number>"),
  }),
  label: { start: () => "Record the pull request", complete: () => "Recorded the pull request" },
  async execute(input, ctx) {
    return await agentRecordPullRequest(ctx.session.id, input.referenceId, input.url);
  },
});
