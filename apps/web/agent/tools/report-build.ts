import { bareReferenceIdSchema } from "@repo/contract/reference/reference-schema";
import { agentReportFailure } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Record that the reference can't be built (too vague, broken files), naming what's missing. Not needed after publish-build.",
  inputSchema: z.object({
    referenceId: bareReferenceIdSchema,
    error: z.string().min(1).max(500),
  }),
  label: { start: () => "Report the build failed", complete: () => "Reported the build failed" },
  async execute(input, ctx) {
    return await agentReportFailure(ctx.session.id, input.referenceId, input.error);
  },
});
