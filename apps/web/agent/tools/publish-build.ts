import { publishSchema } from "@repo/contract/component/component-schema";
import { bareReferenceIdSchema } from "@repo/contract/reference/reference-schema";
import { agentPublish } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";

export default defineTool({
  description:
    "For an `account` reference only: publish the uploaded build into the owner's account, private, and mark this session's build of the reference ready. This ends the build; reply with the component's name and preview URL.",
  inputSchema: publishSchema
    .omit({ referenceId: true })
    .extend({ referenceId: bareReferenceIdSchema }),
  label: {
    start: ({ slug }) => `Publish ${slug}`,
    complete: ({ slug }) => `Published ${slug}`,
  },
  async execute({ referenceId, ...input }, ctx) {
    return await agentPublish(ctx.session.id, referenceId, input);
  },
});
