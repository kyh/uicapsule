import { publishSchema } from "@repo/contract/component/component-schema";
import { agentPublish } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "For an `account` idea only: publish the uploaded build into the owner's account, private, and mark the idea built. This ends the build; reply with the component's name and preview URL.",
  inputSchema: publishSchema
    .omit({ ideaId: true })
    .extend({ ideaId: z.string().regex(/^[a-f0-9]{16}$/u) }),
  async execute({ ideaId, ...input }, ctx) {
    return await agentPublish(ctx.session.id, ideaId, input);
  },
});
