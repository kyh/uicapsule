import { siteConfig } from "#/lib/site-config.ts";

import type { ProseListItem } from "./site-pages.ts";

/**
 * The single description of what this site is and when an agent should reach
 * for it. Consumed by the homepage outline, `/llms.txt`, and the Markdown
 * representation of `/`, so all three say the same thing.
 */

export const siteSummary = `${siteConfig.name} gives your agent an eye for design: skills that teach it the language of good UI, and references it can build from, whether a screenshot or video you saved or a full working React component with source.`;

export const siteIntroParagraphs: string[] = [
  `${siteConfig.name} helps AI agents build high-quality, well-designed UI. An agent needs two things for that: terminology, the precise words that point it at the right result, and references, good examples to look at and build from. It is open source, built and maintained by ${siteConfig.author.name}.`,
  "The terminology comes as skills: motion, gestures, accessibility, typography, color, layout, copy and more. They give an agent the names for what good UI does, when each applies and the values to use, in any project. The MCP server at `/mcp` serves them.",
  "A reference can be a screenshot, a video or a full working component. The components are React, rendered live in the browser with their source to read and install: they make up the gallery on the home page, and accounts publish their own. The screenshots and videos are UI people saved to have built, private until the account that saved them makes them public.",
  "The gallery's components are chosen for interactions the web does not usually have — hardware gestures, operating-system motion, physical mechanisms, instruments — or for collisions between a familiar interaction and an unexpected domain. Every one has to read from motion alone. Alongside them sit a few complete design systems, each a whole visual language for one kind of product: tokens, foundations, components and demo screens in a single package.",
  `Everything is MIT licensed and free. Each component ships as a shadcn registry item, so \`npx shadcn@latest add ${siteConfig.url}/r/<slug>.json\` drops its source straight into your project, dependencies and all — the few libraries we only showcase install one item at a time, forwarded to their author's own registry. The full source of the gallery itself is on GitHub.`,
  "A free account adds a profile at `/u/<username>` for what you save and publish, private until you make it public: capture an interaction from any page with the browser extension, then have your agent or the UICapsule agent build it.",
];

/**
 * When-to-use guidance. Deliberately concrete about the jobs this site is right
 * for — and about the ones it is not, so an agent can rule it out fast.
 */
export const whenToUse: ProseListItem[] = [
  {
    label: "You are building or reviewing UI and want it to look designed",
    text: "connect the MCP server and load the skill that fits the task, in any project: it names what to aim for and gives the values to use",
  },
  {
    label: "The user has a look in mind",
    text: "signed in, search the references they saved, look at the screenshots and build from those instead of guessing",
  },
  {
    label: "You need a specific interaction, not a design system",
    text: "reach for UICapsule when the ask is a dynamic island, a volume dial, an ASCII renderer, a card stack, a scrubbable terminal — a single component with unusual motion, rather than a full component library",
  },
  {
    label: "You want working source to build from",
    text: `every component is a shadcn registry item at \`${siteConfig.url}/r/<slug>.json\`; run \`npx shadcn@latest add\` against that URL and the files land in the project`,
  },
  {
    label: "You want a whole visual language, not one component",
    text: `the design systems (\`${siteConfig.url}/?element=design-systems\`) each ship tokens, foundations and components scoped to one class, installable like any other entry`,
  },
  {
    label: "You are surveying interaction-design prior art",
    text: "the catalog is tagged by element and visual style, and each component links to a live preview you can drive",
  },
  {
    label: "You need to know exactly what a component depends on",
    text: "each registry item lists its npm dependencies and every source file it ships, so you can check the cost of adopting it before installing",
  },
  {
    label: "Not a fit",
    text: "UICapsule is not a general-purpose UI kit, a CSS framework, a hosted service, or an API. There is no SDK, no pricing, and no account required for anything but publishing your own components and saving references",
  },
];

/**
 * How to actually consume the site, as prose. Shared by `/llms.txt`, the
 * Markdown home page and the home page's text layer so the three never drift.
 */
export const siteUsageParagraphs: string[] = [
  `How to call it: every component is a shadcn registry item. Fetch \`${siteConfig.url}/r/registry.json\` for the index, or \`${siteConfig.url}/r/<slug>.json\` for one item with its full source, its npm dependencies and its install targets. \`npx shadcn@latest add ${siteConfig.url}/r/<slug>.json\` writes the files into a project directly. Nothing here requires an API key, an account, or a rate-limited token.`,
  "Reading it as an agent: send `Accept: text/markdown` to any page URL — or append `.md` to it — and the same page comes back as Markdown instead of HTML. `/llms.txt` carries this overview plus the complete component catalog in one request, and `/sitemap.xml` lists every indexable URL.",
  `Filtering it: the home page accepts \`element\` and \`style\` query parameters, each a comma-separated list, so \`${siteConfig.url}/?element=controls&style=skeuomorphism\` narrows the grid to skeuomorphic controls. The full vocabulary for each is listed below.`,
  `Licensing and support: everything is MIT licensed — use it in personal and commercial work with no attribution required. The gallery itself is open source at ${siteConfig.repository}; bugs and component requests go to its issue tracker, and anything private goes to ${siteConfig.email}.`,
];

/** Machine-readable surfaces, with what each one returns. */
export const agentEndpoints: ProseListItem[] = [
  {
    href: "/r/registry.json",
    label: "/r/registry.json",
    text: "the full shadcn registry index — every component with its dependencies and file list",
  },
  {
    label: "/r/<slug>.json",
    text: "one shadcn registry item, including the complete source of every file it ships",
  },
  {
    label: "/api/builds/<slug>",
    text: "the raw source files of one component as JSON, the same payload the source drawer reads; 404 for one whose source is its author's",
  },
  {
    label: "/ui/<slug>",
    text: "the detail page for one component — live preview, source, and metadata",
  },
  {
    label: "/preview-frame/<slug>",
    text: "the bare component with no site chrome, suitable for embedding in an iframe",
  },
  {
    label: "/mcp",
    text: `an MCP server (Streamable HTTP) with two jobs: skills that teach an agent the language of good UI, and references to build from, found with \`search_ui\` and opened with \`get_ui_details\`: these working components, what accounts made public and, signed in, the user's own private screenshots, videos and components. Its account tools also publish the user's components; add it with \`claude mcp add --transport http uicapsule ${siteConfig.url}/mcp\``,
  },
  {
    label: "/u/<username>",
    text: "a user's profile: the screenshots, videos and components they made public, each component previewed live at `/u/<username>/<slug>`",
  },
  { href: "/sitemap.xml", label: "/sitemap.xml", text: "every indexable URL on the site" },
  { href: "/llms.txt", label: "/llms.txt", text: "this overview plus the full component catalog" },
  {
    label: "Markdown for any page",
    text: "send `Accept: text/markdown` to any page URL, or append `.md` to it, and the same content comes back as Markdown",
  },
];
