import { siteConfig } from "../site-config.ts";

/** What the MCP server tells a client about references, after what it says about publishing. */
export const referenceInstructions = [
  `Its reference tools work with the user's private references on ${siteConfig.name}: things they saw on a page and saved to be built, with the browser extension, the site, or you. A reference holds a screenshot or recording, their note, and, when it came from a page, its address and the element's CSS selector and HTML. They need the same sign-in as publishing.`,
  "To save one, start_reference names its files and returns upload commands; run them, then save_reference.",
  'When the user asks you to build a reference ("build my latest reference"), list_references finds it and get_reference returns everything saved. Look at every file before writing code: the motion and the interaction are what they saved it for. Build it as a content component, then publish it with the publishing tools, passing the reference id to publish_component so the reference is marked built.',
  "build_reference has the UICapsule agent build it instead, within the account's monthly allowance; for an admin, the agent builds it into a pull request on the repository rather than the account. delete_reference removes one for good; use it only when the user asks.",
].join(" ");
