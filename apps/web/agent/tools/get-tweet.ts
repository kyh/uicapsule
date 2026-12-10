import { readTweet } from "@repo/service/reference/tweet";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Read a post on X (x.com or twitter.com): its text, author and every photo, video and GIF. Each item's `sources` lists its files best first (a photo's original, a video's mp4 renditions by bitrate) and `poster` its first frame; download them with curl. A post with no media of its own returns the media of the post it quotes. A reference saved from a post usually already holds these files: use this for a link whose media isn't in the request.",
  inputSchema: z.object({ url: z.url().describe("The post's link") }),
  label: { start: () => "Read the post on X", complete: () => "Read the post on X" },
  async execute(input) {
    return await readTweet(input.url);
  },
});
