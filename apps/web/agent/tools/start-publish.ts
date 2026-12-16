import { componentSlugSchema } from "@repo/contract/component/component-schema";
import { bareReferenceIdSchema } from "@repo/contract/reference/reference-schema";
import { agentStartPublish } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "For an `account` reference only: start a build in the reference owner's account under a slug. Returns the build id and the assetBase to set as the bundler's public path. Then bundle, call get-upload-urls, upload and call publish-build.",
  inputSchema: z.object({
    referenceId: bareReferenceIdSchema,
    slug: componentSlugSchema.describe("The component's slug in the owner's account"),
  }),
  label: {
    start: ({ slug }) => `Start a build of ${slug}`,
    complete: ({ slug }) => `Started a build of ${slug}`,
  },
  async execute(input, ctx) {
    return await agentStartPublish(ctx.session.id, input.referenceId, input.slug);
  },
});
