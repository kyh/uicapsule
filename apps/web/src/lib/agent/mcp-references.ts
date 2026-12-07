import { siteConfig } from "../site-config.ts";

/** What the MCP server tells a client about references, after what it says about publishing. */
export const referenceInstructions = [
  `Its reference tools work with the user's private references on ${siteConfig.name}: interfaces and motion they saw and saved, with the browser extension, the site, or you. A reference holds a screenshot or recording, their note, tags, who made the original, and, when it came from a page, its address and, for a picked element, its CSS selector, HTML and spec: the computed styles of it and its children, the rules that change it on hover, focus or press, its keyframes, custom properties and fonts. They need the same sign-in as publishing.`,
  'They are the user\'s taste: before building UI they may have saved something like ("a picker like the ones I saved", "my onboarding refs"), search_references by words or tags and follow what you find. get_reference returns the screenshots as images to look at.',
  "To save one, start_reference names its files and returns upload commands; run them, then save_reference. Saved with only links, the first link's image or video and its author come with it. update_reference renames, re-notes or re-tags one.",
  'When the user asks you to build a reference ("build my latest reference"), list_references or search_references finds it and get_reference returns everything saved. Look at every file and the element spec before writing code: the motion and the interaction are what they saved it for. Build it as a content component, then publish it with the publishing tools, passing the reference id to publish_component so the reference is marked built.',
  "build_reference has the UICapsule agent build it instead, within the account's monthly allowance; for an admin, the agent builds it into a pull request on the repository rather than the account. delete_reference removes one for good; use it only when the user asks.",
].join(" ");
