import { componentSlugSchema } from "@repo/contract/reference/component-schema";
import { bareReferenceIdSchema } from "@repo/contract/reference/reference-schema";
import { agentStartPublish } from "@repo/service/agent-build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "For an `account` reference only: reserve a bundle in the reference owner's account under a slug. Returns the bundle id and the assetBase to set as the bundler's public path. Then bundle, call get-upload-urls, upload and call publish-component.",
  inputSchema: z.object({
    referenceId: bareReferenceIdSchema,
    slug: componentSlugSchema.describe("The component's slug in the owner's account"),
  }),
  label: {
    start: ({ slug }) => `Reserve an upload for ${slug}`,
    complete: ({ slug }) => `Reserved an upload for ${slug}`,
  },
  async execute(input, ctx) {
    return await agentStartPublish(ctx.session.id, input.referenceId, input.slug);
  },
});
