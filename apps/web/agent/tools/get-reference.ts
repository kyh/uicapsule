import { agentReference } from "@repo/service/build/agent-build";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Read the reference this session is building: its name, note, links, the page and element it came from, what that page said about it (`post`: a post's text, author and media links, or the page's tags), the URL of every file (screenshots and videos), and its `target`. An `account` reference comes with the owner's username: publish it into their account with start-publish, get-upload-urls and publish-build. A `repository` reference (an admin's) is built into the repository: open a pull request and record it with report-pull-request. A reference can be built many times: its `builds` list what earlier builds made, and each build is a new component, so publish under a slug none of them used.",
  inputSchema: z.object({ referenceId: z.string().regex(/^[a-f0-9]{16}$/u) }),
  label: { start: () => "Read the reference", complete: () => "Read the reference" },
  async execute(input, ctx) {
    return await agentReference(ctx.session.id, input.referenceId);
  },
});
