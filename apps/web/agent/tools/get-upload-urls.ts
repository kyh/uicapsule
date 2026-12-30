import { createUploadSchema } from "@repo/contract/reference/component-schema";
import { bareReferenceIdSchema } from "@repo/contract/reference/reference-schema";
import { agentUploadUrls } from "@repo/service/agent-build/agent-build";
import { defineTool } from "eve/tools";

import { uploadCommand } from "../../src/lib/agent/mcp-publish.ts";

export default defineTool({
  description:
    "For an `account` reference only: one signed upload URL, and the curl command that uses it, per file of the bundle (dist/index.js, dist/index.css, dist/source/…, optional dist/cover.mp4). Run every command from the dist directory. URLs last 15 minutes.",
  inputSchema: createUploadSchema.extend({ referenceId: bareReferenceIdSchema }),
  label: { start: () => "Get upload links", complete: () => "Got upload links" },
  async execute({ referenceId, ...input }, ctx) {
    const { uploads } = await agentUploadUrls(ctx.session.id, referenceId, input);

    return { uploads: uploads.map((upload) => ({ ...upload, command: uploadCommand(upload) })) };
  },
});
