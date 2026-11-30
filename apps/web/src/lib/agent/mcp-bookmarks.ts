import { siteConfig } from "../site-config";

/** What the MCP server tells a client about bookmarks, after what it says about publishing. */
export const bookmarkInstructions = [
  `Its bookmark tools read what the user saved to their ${siteConfig.name} account with the browser extension: a screenshot of part of a page they want built, the page's address, their note, and sometimes a video, the element's CSS selector and its HTML. They need the same sign-in as publishing.`,
  'When the user asks you to build a bookmark ("build my latest bookmark"), list_bookmarks finds it and get_bookmark returns everything saved. Look at the screenshot and any video before writing code: the motion and the interaction are what they saved it for. Build it in their project, or publish it with the publishing tools if they ask.',
  "delete_bookmark removes one for good; use it only when the user asks.",
].join(" ");
