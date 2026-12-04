import { siteConfig } from "../site-config.ts";

/** What the MCP server tells a client about ideas, after what it says about publishing. */
export const ideaInstructions = [
  `Its idea tools work with the user's private ideas on ${siteConfig.name}: things they saw on a page and saved to be built, with the browser extension, the site, or you. An idea holds a screenshot or recording, their note, and, when it came from a page, its address and the element's CSS selector and HTML. They need the same sign-in as publishing.`,
  "To save one, start_idea names its files and returns upload commands; run them, then save_idea.",
  'When the user asks you to build an idea ("build my latest idea"), list_ideas finds it and get_idea returns everything saved. Look at every file before writing code: the motion and the interaction are what they saved it for. Build it as a content component, then publish it with the publishing tools, passing the idea id to publish_component so the idea is marked built.',
  "build_idea has the UICapsule agent build it instead, within the account's monthly allowance; for an admin, the agent builds it into a pull request on the repository rather than the account. delete_idea removes one for good; use it only when the user asks.",
].join(" ");
