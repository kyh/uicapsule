import { componentSlugSchema } from "@repo/contract/component/component-schema";
import { agentStartPublish } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "For an `account` capture only: start a build in the capture owner's account under a slug. Returns the build id and the assetBase to set as the bundler's public path. Then bundle, call get-upload-urls, upload and call publish-build.",
  inputSchema: z.object({
    captureId: z.string().regex(/^[a-f0-9]{16}$/u),
    slug: componentSlugSchema.describe("The component's slug in the owner's account"),
  }),
  async execute(input, ctx) {
    return await agentStartPublish(ctx.session.id, input.captureId, input.slug);
  },
});
