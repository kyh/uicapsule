import { readLink } from "@repo/service/reference/sources/read-link";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Read a link a reference points at: its text, author, title and every image and video, through that site's own reader (a post on X brings every photo, video and GIF, or those of the post it quotes) or, for any other site, the page's tags. Each item's `sources` lists its files best first (a photo's original, a video's renditions by bitrate) and `poster` a still; download them with curl. Nothing is downloaded for you. A reference saved from a link usually already holds these files: use this for a link whose media isn't in the request.",
  inputSchema: z.object({ url: z.url().describe("The link") }),
  label: { start: () => "Read the link", complete: () => "Read the link" },
  async execute(input) {
    return await readLink(input.url);
  },
});
