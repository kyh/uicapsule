import { agentCapture } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Read the capture this session is building: its name, note, references, the page and element it came from, the URL of every file (screenshots and videos), who to credit, and the target: `pull-request` (a public capture: build it into the repository and open a pull request) or `account` (a user's capture: build it and publish it into their account with start-publish, get-upload-urls and publish-build).",
  inputSchema: z.object({ captureId: z.string().regex(/^[a-f0-9]{16}$/u) }),
  async execute(input, ctx) {
    return await agentCapture(ctx.session.id, input.captureId);
  },
});
