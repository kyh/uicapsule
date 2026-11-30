import { publishSchema } from "@repo/contract/component/component-schema";
import { agentPublish } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "For an `account` capture only: publish the uploaded build into the owner's account, private, and mark the capture built. This ends the build; reply with the component's name and preview URL.",
  inputSchema: publishSchema
    .omit({ captureId: true })
    .extend({ captureId: z.string().regex(/^[a-f0-9]{16}$/u) }),
  async execute({ captureId, ...input }, ctx) {
    return await agentPublish(ctx.session.id, captureId, input);
  },
});
