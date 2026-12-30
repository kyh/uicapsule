import { publishSchema } from "@repo/contract/reference/component-schema";
import { bareReferenceIdSchema } from "@repo/contract/reference/reference-schema";
import { agentPublish } from "@repo/service/agent-build/agent-build";
import { defineTool } from "eve/tools";

export default defineTool({
  description:
    "For an `account` reference only: publish the uploaded bundle into the owner's account, private, and mark this session's build of the reference ready. This ends the build; reply with the component's name and preview URL.",
  inputSchema: publishSchema
    .omit({ referenceIds: true })
    .extend({ referenceId: bareReferenceIdSchema }),
  label: {
    start: ({ slug }) => `Publish ${slug}`,
    complete: ({ slug }) => `Published ${slug}`,
  },
  async execute({ referenceId, ...input }, ctx) {
    return await agentPublish(ctx.session.id, referenceId, input);
  },
});
