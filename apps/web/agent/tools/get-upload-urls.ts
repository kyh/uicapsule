import { createUploadSchema } from "@repo/contract/component/component-schema";
import { agentUploadUrls } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

import { uploadCommand } from "../../src/lib/agent/mcp-publish.ts";

export default defineTool({
  description:
    "For an `account` reference only: one signed upload URL, and the curl command that uses it, per file of the build (dist/index.js, dist/index.css, dist/source/…, optional dist/cover.mp4). Run every command from the dist directory. URLs last 15 minutes.",
  inputSchema: createUploadSchema.extend({ referenceId: z.string().regex(/^[a-f0-9]{16}$/u) }),
  label: { start: () => "Get upload links", complete: () => "Got upload links" },
  async execute({ referenceId, ...input }, ctx) {
    const { uploads } = await agentUploadUrls(ctx.session.id, referenceId, input);

    return { uploads: uploads.map((upload) => ({ ...upload, command: uploadCommand(upload) })) };
  },
});
