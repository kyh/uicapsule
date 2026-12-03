import { siteConfig } from "../site-config.ts";

/** What the MCP server tells a client about captures, after what it says about publishing. */
export const captureInstructions = [
  `Its capture tools work with the user's private build queue on ${siteConfig.name}: things they saw on a page and saved to be built, with the browser extension, the site, or you. A capture holds a screenshot or recording, their note, and, when it came from a page, its address and the element's CSS selector and HTML. They need the same sign-in as publishing.`,
  "To save one, start_capture names its files and returns upload commands; run them, then save_capture. An admin's capture is filed as a request issue on the repository instead of kept in the queue.",
  'When the user asks you to build a capture ("build my latest capture"), list_captures finds it and get_capture returns everything saved. Look at every file before writing code: the motion and the interaction are what they saved it for. Build it as a content component, then publish it with the publishing tools, passing the capture id to publish_component so the capture is marked built.',
  "build_capture has the UICapsule agent build it instead, within the account's monthly allowance. delete_capture removes one for good; use it only when the user asks.",
].join(" ");
