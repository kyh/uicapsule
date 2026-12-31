import {
  AGENT_BUILDS_PER_MONTH,
  ANONYMOUS_REFERENCES_PER_HOUR,
} from "@repo/contract/reference/reference-schema";

import { siteConfig } from "#/lib/site-config.ts";

import {
  mcpClaudeCodeCommand,
  mcpConfigJson,
  mcpInstallPath,
  mcpInstallPrompt,
  mcpServerUrl,
} from "./mcp-install-prompt.ts";
import { REPO_SKILLS } from "./mcp-skills.ts";
import { MCP_GALLERY_TOOLS, MCP_TOOLS, mcpTool } from "./mcp-tools.ts";

/**
 * The prose pages, authored once and rendered twice: as JSX by
 * `(main)/(app)/<page>/page.tsx` and as Markdown by the content-negotiated
 * `/api/markdown` handler. Keeping one source stops the two representations
 * from drifting — an agent reading the Markdown gets the same words a person
 * reads in the browser.
 *
 * Copy is plain text plus the inline markup `inline-markup.ts` defines:
 * `**bold**`, `` `code` `` and `[label](href)`. An href is an app path, an
 * off-site URL, `mailto:`, or an in-page `#anchor` naming a heading's id.
 */

export interface ProseListItem {
  label: string;
  /** When present the label renders as a link. */
  href?: string;
  /** Trailing note, rendered after an em dash. */
  text?: string;
}

/**
 * Whether an href has to be a plain `<a>` rather than a `next/link`.
 *
 * True for anything that is not an absolute app path — off-site URLs,
 * `mailto:`, in-page `#anchors` — and for the on-site URLs that are route
 * handlers rather than App Router pages — `/llms.txt`, `/sitemap.xml`,
 * `/r/*.json`, any `.md`. The client router would fetch an RSC payload for
 * those, get Markdown, XML or JSON back, and have to fall back to a full page
 * load; prefetch on hover would pull the whole file down for nothing.
 *
 * A trailing file extension is the test, because that is exactly what separates
 * this site's route handlers from its pages.
 */
export const rendersOutsideRouter = (href: string) => {
  if (!href.startsWith("/")) {
    return true;
  }

  const lastSegment = href.split(/[?#]/u)[0]?.split("/").pop() ?? "";

  return lastSegment.includes(".");
};

export type ProseBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string; level?: 2 | 3 }
  | { kind: "list"; items: ProseListItem[] }
  | { kind: "bullets"; items: string[] }
  | { kind: "table"; columns: string[]; rows: string[][] }
  | { kind: "code"; text: string; language: "json" | "sh" | "text"; label?: string }
  | { kind: "divider" };

/** What a page says about itself: its metadata and its share card read this. */
export interface PageCopy {
  /** Route path, also the canonical URL suffix and the sitemap entry. */
  path: string;
  /** `<title>`, `og:title` and the share card's heading (the layout appends the site name). */
  title: string;
  /** `<meta name="description">`, the llms.txt note, the Markdown summary and the card. */
  description: string;
}

export interface ProsePage extends PageCopy {
  /** Rendered as the page's single `<h1>` and as the Markdown `#` heading. */
  heading: string;
  /** `<priority>` in sitemap.xml. Omitted for pages the sitemap leaves out. */
  sitemapPriority?: number;
  blocks: ProseBlock[];
}

/**
 * A heading's anchor, the way GitHub-flavoured Markdown derives it: lower case,
 * punctuation dropped, each space a hyphen. The HTML page sets the same id, so
 * an `#anchor` link works in both representations.
 */
export const slugifyHeading = (text: string) =>
  text
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replaceAll(" ", "-");

/**
 * One id per heading block (`undefined` for every other block), unique across
 * the page: a repeated heading takes `-1`, `-2`… in document order, as a
 * Markdown renderer numbers them. `taken` seeds ids already in use above the
 * blocks, such as the page's own `<h1>`.
 */
export const headingIdsFor = (blocks: ProseBlock[], taken: string[] = []) => {
  const used = new Set(taken);

  const claim = (text: string) => {
    const base = slugifyHeading(text);
    let id = base;

    for (let suffix = 1; used.has(id); suffix += 1) {
      id = `${base}-${suffix}`;
    }

    used.add(id);

    return id;
  };

  return blocks.map((block) => (block.kind === "heading" ? claim(block.text) : undefined));
};

/** Heading ids for a whole page, aligned with `page.blocks`. */
export const headingIds = (page: ProsePage) =>
  headingIdsFor(page.blocks, [slugifyHeading(page.heading)]);

const p = (text: string) => ({ kind: "paragraph", text }) satisfies ProseBlock;
const h2 = (text: string) => ({ kind: "heading", text }) satisfies ProseBlock;

const divider: ProseBlock = { kind: "divider" };

export const aboutPage: ProsePage = {
  blocks: [
    {
      kind: "paragraph",
      text: "Over the years I've built and collected UI pieces that caught my eye: thoughtfully crafted details, interactive concepts that feel natural, design experiments that never found a home.",
    },
    {
      kind: "paragraph",
      text: "UICapsule grew out of that collection. What started as a private stash is now open source, and it has a job: helping AI agents build UI that looks designed.",
    },
    {
      kind: "paragraph",
      text: "An agent needs two things for that. [Skills](/install/mcp), so it makes better UI decisions and its work has taste. And good references to build from, hand-picked by us or by you.",
    },
    {
      kind: "paragraph",
      text: "[Sign up](/auth/login) to save your own UI. Have our agent (or your own) [remix](/install) and make it real.",
    },
    {
      kind: "paragraph",
      text: "If there's an interaction you wish existed, [request it](/request). The best references come from somewhere other than the web.",
    },
  ],
  description: "Why UICapsule exists and who makes it.",
  heading: `${siteConfig.tagline}.`,
  path: "/about",
  sitemapPriority: 0.6,
  title: "About",
};

export const contactPage: ProsePage = {
  blocks: [
    {
      kind: "paragraph",
      text: `${siteConfig.name} is built and maintained by ${siteConfig.author.name}. There is no support desk and no contact form — email and GitHub are the two channels, and both reach the same person.`,
    },
    {
      kind: "paragraph",
      text: "Email is best for anything private: licensing questions, a component you'd like to see built, press, or a request to remove data associated with an account you created here. Expect a reply within a few business days.",
    },
    {
      kind: "paragraph",
      text: "For anything about the code itself — a component that renders wrong, a broken registry item, a dependency that won't install, or a proposal for a new entry in the gallery — open a GitHub issue instead. Bug reports and feature requests both have templates, and keeping them public means the next person who hits the same thing can find the answer.",
    },
    { kind: "heading", text: "Channels" },
    {
      items: [
        {
          href: `mailto:${siteConfig.email}`,
          label: siteConfig.email,
          text: "general enquiries, licensing, privacy requests",
        },
        {
          href: `${siteConfig.repository}/issues`,
          label: "GitHub issues",
          text: "bugs, broken components, feature requests",
        },
        {
          href: "https://x.com/kaiyuhsu",
          label: `${siteConfig.twitter} on X`,
          text: "new components as they ship",
        },
      ],
      kind: "list",
    },
  ],
  description: `How to reach ${siteConfig.name} — email, GitHub issues, and social.`,
  heading: "Get in touch.",
  path: "/contact",
  sitemapPriority: 0.5,
  title: "Contact",
};

const LEGAL_DATE = "December 30, 2026";
const EMAIL = `[${siteConfig.email}](mailto:${siteConfig.email})`;
const LICENSE_URL = `${siteConfig.repository}/blob/main/LICENSE`;

export const privacyPage: ProsePage = {
  blocks: [
    p(`Last updated ${LEGAL_DATE}`),
    p(
      `${siteConfig.name} is made by ${siteConfig.author.name}. This policy explains what we collect when you use uicapsule.com, its component registry, its MCP server and its browser extension, why, who helps us run it, and the choices you have. We keep it short because we collect little: what it takes to run your account, keep your references and let your agent read them. You don't need an account to browse or install components.`,
    ),

    h2("Browser extension"),
    p(
      "The optional UICapsule extension does nothing on a page until you start a capture, and then only in that tab. Only when you press Save does it send what you captured: the screenshot, or the image or video you picked, the page address, the name, notes, tags and maker you give it, and for an element you snapped, its CSS selector, its HTML with scripts removed and its styles. You can turn off HTML, styles and video in its Settings. Signed in, the capture goes to your references, private until you make it public; signed out, it's filed as a public request on GitHub.",
    ),
    p(
      "When what you pick is part of a post on X, Pinterest or Dribbble and you're signed in, it saves that post instead of a screenshot: its link, text, author, time and media links, with the name, notes, tags and maker you give it.",
    ),
    p(
      "The extension doesn't read your browsing history or other tabs, and has no analytics. To save to your account it sends your uicapsule.com sign-in cookie to uicapsule.com only, and never reads or stores it. Its use of what it receives follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.",
    ),

    h2("What we collect"),
    p(
      '**Your account**: your email address, a display name taken from it (the part before the "@"), and the username you pick when you first publish. You sign in with a one-time code we email you, or with your Claude account; there is no password. Signing in with Claude gives us the name and email address on your Claude account, whether Anthropic verified that address, and an identifier for your Claude account that only UICapsule receives, never your Claude credentials.',
    ),
    p(
      "**Your references**: what you save from the extension, the site or your agent. That's screenshots, recordings, images and videos, the page address, what the page says about what you saved (from the extension: a post's text, author and media links, or the page's title, description and preview tags), your name for it, notes, tags and who made the original, and for a picked element its selector, HTML and styles. When you paste a link, our server fetches that public page once to fill in the title and media. For a link to a post on X, it reads the post's text, author, photos and videos from X's public embed service instead, or from FxTwitter (fxtwitter.com) when that fails, and keeps the media with your reference. From a video we also cut still frames, on our own server, and keep them beside it, so an agent that can't play video can see how it moves. Those services see the post's address, never who you are.",
    ),
    p(
      "**What you publish**: a component's name, description, tags, source and built files, under your username.",
    ),
    p(
      "**Requests**: what you send without signing in (a name, a description, links, the name and link to credit you by, and any files) becomes a public issue on our GitHub repository. A link to a post on X brings the post's photos and videos into the issue.",
    ),
    p(
      "**Problem reports**: when your agent finds our MCP server broken, it can report it. What it writes (the problem, the call it made, the error and the app it runs in), and whether it was signed in, becomes a public issue on our GitHub repository. We remove email addresses, access keys and private file links we recognize from it, and never add who you are.",
    ),
    p(
      "**Your agent's access**: when you connect Claude, ChatGPT, Cursor or another MCP client, the authorization it holds, and the UICapsule agent builds you start, to apply the monthly limit.",
    ),
    p(
      "**Tokens for skills you pay for**: when you add a skill library's token in Settings, we store it encrypted and send it only to that library (today, animations.dev or Interface Craft at interfacecraft.dev): once to check it, then about once a day while a connected agent uses its skills. The library sees that UICapsule asked with your token. To answer your agent faster we keep a copy of its skills for up to a day, encrypted so that only your token opens it.",
    ),
    p(
      "**Technical data**: the IP address and browser each sign-in session started from; the logs our hosting keeps to run and protect the service (such as IP address, browser and time of a request); and short-lived counters that limit sign-in attempts, anonymous requests, problem reports and AI searches. The counters for anonymous requests, problem reports and AI searches keep only a one-way hash of your IP address, or of your account when an agent searches or reports signed in. When something fails, our logs also record the error, which can include the ID of the account, upload or agent session involved.",
    ),

    p(
      "When you search the gallery on the site or through an agent, we receive the words you type and any screenshot you select. When you use AI Search, OpenAI processes the query, resized screenshot and public component information through Vercel AI Gateway to find and rank matches. We don’t add your search screenshots to the index or analytics.",
    ),
    p(
      "So that search can find what you save and publish by meaning, we keep an index of your references and components, private ones included: their name, note, tags, maker, the site they came from and the text of the post, a description of what they show, and the colors and layout of their image. OpenAI turns the name, note, tags and description into numbers for that index, through Vercel AI Gateway. When you use AI Search signed in, it also receives the name, note, tags and description of your own private matches, to rank them. Your private entries only ever appear in your own searches.",
    ),
    h2("What we don't do"),
    p(
      "We don't sell your data, show ads or use advertising trackers. We use Vercel Web Analytics to count page views, without cookies and without a profile that follows you across sites. When an agent searches the gallery or opens a component through our MCP server, we record the filters used or the component opened, whether it was signed in, and how many results it got, as an analytics event, so we know what people look for.",
    ),
    p(
      "Your references and the components you publish are private until you make them public, one at a time: until then nobody else can list or search them. A public reference shows anyone its files, name, note, tags, maker, links, page address, description and the public components built from it, on your profile and in search. It never shows the page's captured HTML, selector, styles or text. You can make it private again at any time. Files sit at long, random addresses with no password, so anyone who has one of those addresses can open that file, even after you make the reference private.",
    ),

    h2("Why we use it"),
    p(
      "To provide what you asked for (your account, your references, the components you publish and build, your agent's access): this is the contract between us. To keep the service secure and working, stop abuse, understand what people use and answer you: our legitimate interest. To credit you on a component built from your request, by the name and link you give: your consent, which you can withdraw at any time.",
    ),

    h2("Who helps us"),
    p(
      "Vercel hosts the site, keeps its request logs, stores your files (Vercel Blob), fills in what you save (Vercel Workflows, which holds a copy of the save while it works and deletes it when it finishes), runs Web Analytics, and runs the UICapsule agent in a sandbox. Turso hosts the database. Resend delivers sign-in codes. Anthropic signs you in when you choose Claude. GitHub hosts our code, the public requests and the problem reports.",
    ),
    p(
      "Anthropic powers the UICapsule agent, through Vercel AI Gateway. When you save a reference, Anthropic also receives its images, the text of the page or post it came from and your tags, to describe what it shows and fill in a name, note or tags you left empty. When the agent builds a request we picked up, or a reference you asked it to build, Anthropic receives that request or reference: its text, links, credit, tags, page address, HTML, styles and files. Under its commercial terms, it doesn't train its models on them.",
    ),
    p(
      "Each processes data only to provide its part of the service, under its own security and privacy commitments. We're based in the United States, and so are most of them; transfers from Europe rely on the safeguards the GDPR provides, such as the European Commission's standard contractual clauses.",
    ),
    p(
      "Some component previews load content from other hosts: photos from Unsplash, artwork and model files from jsDelivr, Statically and Google Cloud Storage, one chart from covid-19.kyh.io, and the GitHub profile picture of a requester credited by a GitHub link. Those hosts see your IP address and browser. The one preview that can use your camera, if you allow it, processes the video on your device; it never reaches us.",
    ),

    h2("Cookies and local storage"),
    p(
      "We use only what the service needs: a cookie that keeps you signed in, one that remembers which install tab you last picked on component pages, and your browser's local storage for your theme and the size of the panels on component pages. The extension keeps its settings (where it saves to, and whether to attach video and HTML) in its own storage on your device. No advertising or tracking cookies, so no consent banner.",
    ),

    h2("How long we keep it"),
    p(
      "Your account and everything in it stay until you delete them. Deleting your account in Settings erases your profile, sessions, connected apps, skill library tokens, references and published components, and deletes their files. A session record goes when you sign out, and a skill library's token when you disconnect it in Settings. Sign-in codes expire after five minutes, rate-limit counters after a minute, and anonymous request, problem report and AI search counters after an hour.",
    ),
    p(
      "Files you attach to a request leave our storage once its GitHub issue is filed. The issue stays until we edit or delete it, and a credit on a component we built stays in the repository's history. Hosting logs are kept for a short period, and Web Analytics forgets the hash it counts a visitor by after 24 hours.",
    ),

    h2("Your rights"),
    p(
      `You can delete your account in Settings at any time, and disconnect any agent there. You can also ask us for a copy of your data, or to correct, erase or restrict it, to object to its use, or to withdraw your consent, by writing to ${EMAIL} from your account's email address. We'll also edit or remove a request you filed, a problem your agent reported, or your credit on a component. If you think we got something wrong, you can complain to your data protection authority. If you live in a US state with a privacy law, such as California, these rights are yours too; we don't sell or share personal information for advertising.`,
    ),

    h2("Your agent"),
    p(
      "With the access you granted, and only while it lasts, your agent reads your own references and components beside the public ones. It can save, change, delete and make public your references, publish components and start UICapsule agent builds for you. You can disconnect it from Settings at any time, and it stops at once.",
    ),

    h2("Age"),
    p(
      `${siteConfig.name} is not meant for anyone under 18, and we don't knowingly collect their data.`,
    ),

    h2("Changes"),
    p(
      `If we change this policy, we'll update the date above, and tell you by email before any change that matters. Earlier versions are in [the site's history on GitHub](${siteConfig.repository}/commits/main/apps/web/src/lib/agent/site-pages.ts).`,
    ),

    divider,
    p(`Questions about your data? Write to ${EMAIL}.`),
  ],
  description: `What ${siteConfig.name} collects, why, who helps run it, and the choices you have.`,
  heading: "Privacy",
  path: "/privacy",
  sitemapPriority: 0.4,
  title: "Privacy",
};

export const termsPage: ProsePage = {
  blocks: [
    p(`Last updated ${LEGAL_DATE}`),
    p(
      `These terms govern your use of uicapsule.com, its component registry, its MCP server and its browser extension, made by ${siteConfig.author.name}. By creating an account or using the service, you agree to them. If you don't, please don't use ${siteConfig.name}.`,
    ),

    h2("The service"),
    p(
      `${siteConfig.name} gives AI agents an eye for design: skills that teach them good UI, and references to build from, which are open-source React components, screenshots and videos that you or your agent can browse. With an account, you can also save your own references, have an agent build them into components, publish those, and make any of them public.`,
    ),
    p(
      `${siteConfig.name} is free. Each account gets ${AGENT_BUILDS_PER_MONTH} UICapsule agent builds a month, and anyone can file ${ANONYMOUS_REFERENCES_PER_HOUR} requests an hour without signing in. We'll tell you before anything you use stops being free.`,
    ),

    h2("The components"),
    p(
      `The gallery's components are open source under the [MIT License](${LICENSE_URL}). Install, copy, change and ship them under that license; nothing in these terms limits it. These terms cover the hosted service, not the code. You're welcome to reach the site with automated tools, such as crawlers, AI agents and the shadcn CLI, through the endpoints we publish for them: the registry, the MCP server, llms.txt, the sitemap and each page's Markdown.`,
    ),

    h2("Your account"),
    p(
      `You need to be at least 18 to use ${siteConfig.name}, and you don't need an account to browse or install. You sign in with a code we email you or with your Claude account, so keep both secure: you're responsible for what happens with your account. Tell us at ${EMAIL} if you think someone else is using it.`,
    ),

    h2("What you save"),
    p(
      "You keep every right you have in your references, and you're responsible for them. Save only what you're allowed to: a reference is usually someone else's work, private to you until you make it public, and credited to its maker. Make one public only if you're allowed to share it; its files, name, note, tags, credit and links are then shown to anyone under your username, and we may take it down. Don't use UICapsule to republish, sell or pass off someone else's work as your own.",
    ),
    p(
      "To run the service, you give us permission to store, copy, process and show your references to you and to the agents you connect, to show the ones you make public to anyone, and to hand one to the UICapsule agent when you ask it to build it. This permission ends when you delete them or your account.",
    ),

    h2("Requests and published components"),
    p(
      "A request you file without signing in, with its text, links, credit and files, is published as a public GitHub issue, so leave out anything private. You let us use it to build a component, publish that component under the MIT License, and credit you by the name and link you give. Ideas and feedback you send us are ours to use freely too.",
    ),
    p(
      "A component you publish to your account is private until you make it public; then its name, description, files and source are public under your username. You let us host and show it, and we won't publish it as our own. You're responsible for it, and we may take it down.",
    ),

    h2("Your agent"),
    p(
      "When you connect an agent, it acts for you with the access you granted: reading, saving and changing your references, publishing components and starting builds. You're responsible for what you ask it to do. The UICapsule agent works only on the reference you asked it to build, and each build counts against your monthly limit.",
    ),

    h2("Fair use"),
    p(
      "Don't break the law with UICapsule, upload anything harmful or infringing, try to access other people's data, scrape or overload the service beyond the endpoints we publish, get around its limits, or resell access to it. We may suspend or close an account that does.",
    ),

    h2("Our part"),
    p(
      `The ${siteConfig.name} name, site and design belong to ${siteConfig.author.name}; the gallery's code is MIT. We work to keep the service available and your data safe, but we provide it as is, without warranties, and it may change or be interrupted. To the extent the law allows, we're not liable for indirect losses, nor for loss of content you didn't keep a copy of, and our total liability to you is limited to $50.`,
    ),
    p(
      "Nothing in these terms limits rights you have as a consumer that the law doesn't allow us to limit.",
    ),

    h2("Ending"),
    p(
      `You can stop using ${siteConfig.name} and delete your account in Settings at any time. We may end the service or your access with reasonable notice, or right away if you seriously break these terms.`,
    ),

    h2("Changes and law"),
    p(
      "We may update these terms; we'll update the date above and tell you by email before any change that matters. These terms are governed by California law, and disputes go to the courts of San Francisco County, unless the law where you live gives you other rights.",
    ),

    divider,
    p(`Questions about these terms? Write to ${EMAIL}.`),
  ],
  description: `The terms for using ${siteConfig.name}: the service, its open-source components, what you save and publish, and our part.`,
  heading: "Terms",
  path: "/terms",
  sitemapPriority: 0.3,
  title: "Terms",
};

/** A titled entry on an install page: a step, a feature, a prompt, a permission or a question. */
interface GuideItem {
  title: string;
  text: string;
}

interface GuideStep extends GuideItem {
  /** Shown under the step with a copy button, and fenced in the Markdown. */
  code?: Omit<Extract<ProseBlock, { kind: "code" }>, "kind">;
}

/** The animated demos an install page can play, one per feature. */
export type ShowcaseDemo = "agent-build" | "profile-build" | "save" | "search" | "skills";

export interface GuideFeature extends GuideItem {
  /** The demo the showcase plays while this feature is selected. */
  demo: ShowcaseDemo;
  /** Tool, skill or shortcut names, shown as chips. */
  names: string[];
}

/** One line of the connector card: plain text, a list of names, or a value to copy. */
interface GuideRow {
  label: string;
  text?: string;
  names?: readonly string[];
  /** Shown in monospace with a copy button. */
  copy?: string;
}

/** One way to install: where it goes, how, and a listing to open or something to copy. */
export interface GuideInstall extends GuideStep {
  /** One line for the aside's list of installs. */
  blurb: string;
  /** A store listing: a button beside the text in the Install tab. */
  link?: { label: string; href: string };
  /** Whose mark and colors its listing's button wears. */
  brand?: "chatgpt" | "claude";
  /** What copying `code` does, on the aside's row and the header's button. */
  copyLabel?: string;
  /** The text of its button in the header. An install without one is left to the aside and the Install tab. */
  headerLabel?: string;
}

/**
 * An `/install/<thing>` page laid out like a directory listing: a header with the installs (one
 * button, or a menu when there are several), the feature showcase, then Overview, Install, Permissions and FAQ tabs beside an aside
 * that keeps every install in reach. Its JSX lays these fields out by hand; `installPage` derives
 * the Markdown blocks from the same fields.
 */
export interface InstallGuide extends PageCopy {
  /** The listing's name: the page's `<h1>`. */
  heading: string;
  /** The first step of the Install tab, above the picker. */
  installHeading: string;
  /** Every way to install: the aside's list and the Install tab's picker. The header offers them too. */
  installs: GuideInstall[];
  /** The line under the aside's installs: what it costs and when it asks you to sign in. */
  installsNote: string;
  /** An address to copy, in the aside. */
  address?: string;
  /** What comes after any of the installs, numbered on from them. */
  steps: GuideStep[];
  prompts?: GuideItem[];
  overview: string[];
  featuresHeading: string;
  features: GuideFeature[];
  /** Keyboard shortcuts and menu entries, in the Overview tab. */
  shortcuts?: GuideRow[];
  /** The connector card: `note` sits in its header, across from the name. */
  card?: { title: string; note: string; rows: GuideRow[] };
  permissions: GuideItem[];
  guaranteesHeading: string;
  guarantees: GuideItem[];
  links: { label: string; href: string }[];
  faq: GuideItem[];
}

export const installSectionHeadings = {
  aside: "Add it to",
  faq: "FAQ",
  install: "Install",
  links: "More info",
  overview: "Overview",
  permissions: "Permissions",
  prompts: "Try it",
  shortcuts: "Shortcuts",
} as const;

const rowText = (row: GuideRow) =>
  row.copy === undefined
    ? (row.text ?? (row.names ?? []).map((name) => `\`${name}\``).join(", "))
    : `\`${row.copy}\``;

const guideRows = (title: string | undefined, list: GuideRow[] | undefined) => {
  const blocks: ProseBlock[] =
    title === undefined || list === undefined
      ? []
      : [
          { kind: "heading", text: title },
          { items: list.map((row) => ({ label: row.label, text: rowText(row) })), kind: "list" },
        ];

  return blocks;
};

const guideStep = (item: GuideStep) => {
  const blocks: ProseBlock[] = [
    { kind: "heading", level: 3, text: item.title },
    { kind: "paragraph", text: item.text },
    ...(item.code ? [{ kind: "code" as const, ...item.code }] : []),
  ];

  return blocks;
};

const installPage = (guide: InstallGuide) => {
  const listings = guide.installs.flatMap((install) =>
    install.link === undefined ? [] : [{ ...install.link, text: install.title }],
  );

  const lead: ProseBlock[] = listings.length === 0 ? [] : [{ items: listings, kind: "list" }];

  const prompts: ProseBlock[] = guide.prompts
    ? [
        { kind: "heading", text: installSectionHeadings.prompts },
        {
          items: guide.prompts.map((prompt) => `**${prompt.title}:** ${prompt.text}`),
          kind: "bullets",
        },
      ]
    : [];

  const titled = (items: GuideItem[]) =>
    ({
      items: items.map((item) => ({ label: item.title, text: item.text })),
      kind: "list",
    }) satisfies ProseBlock;

  return {
    blocks: [
      ...lead,
      p(guide.installsNote),
      ...guide.overview.map(p),
      { kind: "heading", text: guide.featuresHeading },
      titled(guide.features),
      { kind: "heading", text: installSectionHeadings.install },
      ...guide.installs.flatMap(guideStep),
      ...guide.steps.flatMap(guideStep),
      ...prompts,
      ...guideRows(guide.card?.title, guide.card?.rows),
      ...guideRows(installSectionHeadings.shortcuts, guide.shortcuts),
      { kind: "heading", text: installSectionHeadings.permissions },
      titled(guide.permissions),
      { kind: "heading", text: guide.guaranteesHeading },
      titled(guide.guarantees),
      { kind: "heading", text: installSectionHeadings.links },
      { items: guide.links, kind: "list" },
      { kind: "heading", text: installSectionHeadings.faq },
      ...guide.faq.flatMap<ProseBlock>((entry) => [
        { kind: "heading", level: 3, text: entry.title },
        { kind: "paragraph", text: entry.text },
      ]),
    ],
    description: guide.description,
    heading: guide.heading,
    path: guide.path,
    sitemapPriority: 0.7,
    title: guide.title,
  } satisfies ProsePage;
};

const siteHost = "www.uicapsule.com";

const trustLinks = [
  { href: siteConfig.repository, label: "Source code" },
  { href: "/contact", label: "Support" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Use" },
];

const listedOn = [
  ...(siteConfig.listings.claude === undefined
    ? []
    : [`[Claude directory](${siteConfig.listings.claude})`]),
  ...(siteConfig.listings.chatgpt === undefined
    ? []
    : [`[ChatGPT and Codex](${siteConfig.listings.chatgpt})`]),
];

export const mcpGuide: InstallGuide = {
  card: {
    rows: [
      { copy: mcpServerUrl, label: "Connector URL" },
      { label: "Interactive tools", names: MCP_TOOLS.interactive },
      { label: "Read-only tools", names: MCP_TOOLS.readOnly },
      { label: "Write/delete tools", names: MCP_TOOLS.write },
      {
        label: "Skills",
        text: `${REPO_SKILLS.length}, over MCP's skills extension`,
      },
      {
        label: "Sign-in",
        text: "Not required to search, install or use skills. Publishing and your own references ask for it.",
      },
    ],
    note: "No API key",
    title: "Connector",
  },
  description:
    "Give your coding agent an eye for design: skills that lead to better UI decisions and tasteful design, and references to build from. One URL, no API key.",
  faq: [
    {
      text: `A remote MCP server at \`${mcpServerUrl}\`. It gives a coding agent an eye for design: skills that lead to better UI decisions and tasteful design, and references to build from, which can be screenshots, videos or full working components with source: ours, and what people made public. With an account, your agent can also build from what you saved with the browser extension and publish your own components.`,
      title: "What is the UICapsule MCP server?",
    },
    {
      text: "Any client that connects to a remote server over Streamable HTTP. The tools work in all of them. The skills arrive through MCP's skills extension, so they appear only in clients that support it. Clients that render MCP Apps, Claude and ChatGPT among them, also show search results as a gallery you can browse.",
      title: "Which agents work with it?",
    },
    {
      text: "Yes. There is no key and no usage limit, and you need an account only to publish your own components and to save or read your private references.",
      title: "Is it free?",
    },
    {
      text: "Only when your agent first publishes a component, saves a reference or reads your private ones for you. Your client opens a page where you sign in with a code we email you, or with Claude, and allow the agent. Everything else on the server works without an account.",
      title: "When do I need to sign in?",
    },
    {
      text: "Search counts and the components looked up are recorded as anonymous analytics events, so we can see what people look for. The [Privacy Policy](/privacy) has the details.",
      title: "What does it record?",
    },
    {
      text: `Open source skills we picked, served unchanged at a pinned version. Sources and licenses are listed [in our repository](${siteConfig.repository}/blob/main/skills/THIRD_PARTY.md).`,
      title: "Where do the skills come from?",
    },
    {
      text: "Yes, for libraries we support, today [animations.dev](https://animations.dev) and [Interface Craft](https://www.interfacecraft.dev). Paste the token from your membership in [Settings](/settings) under Private skills, and agents signed in to your account get its skills beside ours. Where both have a skill by the same name, you get the library's. We fetch them with your token and keep a copy for up to a day, encrypted so that only your token opens it. To get a library's updates sooner, disconnect it and paste your token again. If your agent isn't signed in yet, ask it to show your UICapsule references: that asks you to sign in. Then reconnect the server so your agent lists the skills again.",
      title: "Can it serve skills I pay for?",
    },
  ],
  features: [
    {
      demo: "search",
      names: [mcpTool.search, mcpTool.details],
      text: "Search by what something does or looks like. Hosts that render MCP Apps show the results as a gallery; pick a working component and your agent gets its source, dependencies and the shadcn command that installs it.",
      title: "Find a reference",
    },
    {
      demo: "skills",
      names: ["better-motion", "animate", "better-accessibility", "interface-review"],
      text: `${REPO_SKILLS.length} skills on motion, gestures, accessibility, typography, color, layout, copy, capturing a style and React performance and composition. They help your agent make better UI decisions and turn out tasteful work, in any project.`,
      title: "Build better UI",
    },
    {
      demo: "agent-build",
      names: [mcpTool.details, mcpTool.uploads, mcpTool.publish],
      text: "Signed in, your agent reads what you saved: the screenshots and videos, the element's computed styles and your notes. It builds one and publishes it to your account, private until you make it public.",
      title: "Build from your own",
    },
  ],
  featuresHeading: "What your agent gets",
  guarantees: [
    {
      text: "No API key, and no account to search, install or use the skills. Only publishing and references ask you to sign in.",
      title: "No key",
    },
    {
      text: "The gallery tools only answer questions, and your agent writes any files, usually by running the shadcn command it gets back. Publishing writes only to your own account. The one thing it can write in public is a report that this server is broken.",
      title: "Read-only gallery",
    },
    {
      text: `The components are MIT licensed, and the server is [open source](${siteConfig.repository}).`,
      title: "Open source",
    },
    {
      text: "It ships with every deploy of the site, so there is no package to update.",
      title: "Always current",
    },
  ],
  guaranteesHeading: "No key to start",
  heading: "UICapsule MCP",
  address: mcpServerUrl,
  installHeading: "Add to your agent",
  installs: [
    ...(siteConfig.listings.chatgpt === undefined
      ? []
      : [
          {
            blurb: "A plugin that bundles the same skills.",
            brand: "chatgpt" as const,
            headerLabel: "ChatGPT",
            link: { href: siteConfig.listings.chatgpt, label: "Add to ChatGPT" },
            text: `Add the [UICapsule plugin](${siteConfig.listings.chatgpt}) in ChatGPT. It bundles the same skills, since ChatGPT doesn't load skills over MCP.`,
            title: "ChatGPT and Codex",
          },
        ]),
    siteConfig.listings.claude === undefined
      ? {
          blurb: "A custom connector, on the web, desktop and mobile.",
          text: `Add a [custom connector](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) under **Settings → Connectors** and paste \`${mcpServerUrl}\`. It works on claude.ai, the desktop app and mobile.`,
          title: "Claude",
        }
      : {
          blurb: "From Claude's directory, on the web, desktop and mobile.",
          brand: "claude" as const,
          headerLabel: "Claude",
          link: { href: siteConfig.listings.claude, label: "Add to Claude" },
          text: `Add the [UICapsule plugin](${siteConfig.listings.claude}) from Claude's directory, on the web, desktop or mobile. If your plan can't install it, add a [custom connector](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) under **Settings → Connectors** and paste \`${mcpServerUrl}\`.`,
          title: "Claude",
        },
    {
      blurb: "One command, for every project.",
      code: { label: "Terminal", language: "sh", text: mcpClaudeCodeCommand },
      copyLabel: "Copy command",
      text: "Run this once. It adds the server to Claude Code for every project.",
      title: "Claude Code",
    },
    {
      blurb: "Cursor, VS Code, Windsurf: a remote server in their config.",
      code: { label: "mcp.json", language: "json", text: mcpConfigJson },
      copyLabel: "Copy config",
      text: "Cursor, VS Code, Windsurf and other clients take a remote server in their MCP config. The shape varies a little by client; the URL is the part that matters.",
      title: "Cursor and others",
    },
    {
      blurb: "Paste it in and the agent sets itself up.",
      code: { label: "Prompt", language: "text", text: mcpInstallPrompt },
      copyLabel: "Copy install prompt",
      headerLabel: "Other",
      text: "Paste this into any coding agent and it sets itself up.",
      title: "Any agent",
    },
  ],
  installsNote: "No API key. You sign in only to publish or to use your references.",
  links: trustLinks,
  overview: [
    "The UICapsule MCP server gives your agent what it needs to build UI that looks designed: skills and references.",
    "Skills lead it to better UI decisions and tasteful work, from motion and gestures to type, color and layout, in any project. References show it what to build: screenshots, videos and full working components, hand-picked by us or by you, that it can install and adapt. Once you sign in, it also reads the references you saved, builds them and publishes the result to your account.",
    "Searching, installing and the skills need no account. Your agent asks you to sign in the first time it publishes a component or opens your private references.",
  ],
  path: mcpInstallPath,
  permissions: [
    {
      text: `${MCP_TOOLS.interactive.map((name) => `\`${name}\``).join(", ")} searches every public reference and, signed in, your private ones. Where the host renders MCP Apps, it opens the results as a gallery view you can browse.`,
      title: `Interactive (${MCP_TOOLS.interactive.length})`,
    },
    {
      text: `${MCP_TOOLS.readOnly.map((name) => `\`${name}\``).join(", ")}. It changes nothing. Anything featured or public is open to anyone; reading your private references asks you to sign in.`,
      title: `Read-only (${MCP_TOOLS.readOnly.length})`,
    },
    {
      text: `${MCP_TOOLS.write.map((name) => `\`${name}\``).join(", ")}. \`${mcpTool.report}\` files a problem with the server itself as a public GitHub issue, and needs no account. The rest act only on your own account, after you sign in and allow the agent: they save and edit references, upload files, publish, change visibility and delete.`,
      title: `Write and delete (${MCP_TOOLS.write.length})`,
    },
  ],
  prompts: [
    {
      text: "Find a uicapsule component for a volume slider and install it in this app",
      title: "Find",
    },
    {
      text: "Use the uicapsule dynamic-island component as the starting point for our toasts",
      title: "Start from",
    },
    {
      text: "Review the animations on this screen with the better-motion skill and fix what's off",
      title: "Polish",
    },
    {
      text: "Build my latest UICapsule reference and publish it to my account",
      title: "Build",
    },
    {
      text: "Use break-ui to try this card with worst-case data, then fix what breaks",
      title: "Stress-test",
    },
  ],
  steps: [
    {
      text: `Ask your agent to list its uicapsule tools. It should name ${MCP_GALLERY_TOOLS.map((name) => `\`${name}\``).join(" and ")}.`,
      title: "Check it worked",
    },
  ],
  title: "MCP server",
};

const extensionSource = `${siteConfig.repository}/tree/main/apps/extension`;

export const extensionGuide: InstallGuide = {
  description:
    "See an interaction you want built? Select it on any page and save it as a reference, with a screenshot, the element's styles and a link back.",
  faq: [
    {
      text: "Signed in, to your references, on your profile at `/u/<username>`, where only you and the agents you allow can see it until you make it public. Build it there with the UICapsule agent, or connect yours to the [MCP server](/install/mcp) and ask it, like “build my latest UICapsule reference”. Signed out, it's filed as a public request on our GitHub, with the credit you give: if we pick it up, we build it into the gallery.",
      title: "Where does it go?",
    },
    {
      text: "Chrome, and other Chromium browsers that install from the Chrome Web Store, such as Edge and Brave.",
      title: "Which browsers does it work in?",
    },
    {
      text: "Only the tab you start a capture in, and only after you start it from the toolbar, a shortcut or the right-click menu. The [Privacy Policy](/privacy) lists exactly what it sends.",
      title: "What pages can it see?",
    },
  ],
  features: [
    {
      demo: "save",
      names: ["⌥⇧R", "⌥⇧V", "Right-click"],
      text: "Hover to highlight an element and click to snap to it, or drag a box. Draw an arrow or pin a note on top, then press Save: it names itself. A picked video keeps its motion.",
      title: "Save a reference",
    },
    {
      demo: "profile-build",
      names: ["Build with UIC agent", "Build with your agent"],
      text: "It lands on your profile, where only you see it. Open it to build it with the UICapsule agent, or copy a prompt for your own over MCP. The component is published to your account, private until you make it public.",
      title: "Build it",
    },
  ],
  featuresHeading: "What it does",
  guarantees: [
    {
      text: "Nothing is saved until you press **Save**. Nothing is sent while you look around.",
      title: "You decide when",
    },
    {
      text: "A screenshot of what you selected, the page address, your note and a name, filled in from what you picked or the page title until you change it. A snapped element adds a CSS selector and, unless you turn it off in Settings, its HTML.",
      title: "What it sends",
    },
    {
      text: "Sign in on uicapsule.com with a code we email you to save to your own references. The extension uses whichever account you're signed in to there, and keeps no password or token of its own.",
      title: "Your account",
    },
    {
      text: `Like the rest of the site, the extension is [open source](${extensionSource}).`,
      title: "Open source",
    },
  ],
  guaranteesHeading: "Only what you capture",
  heading: "UICapsule for Chrome",
  installHeading: "Add it to Chrome",
  installs: [
    {
      blurb: "Free on the Chrome Web Store, for Edge and Brave too.",
      headerLabel: "Add to Chrome",
      link: { href: siteConfig.listings.chromeWebStore, label: "Add to Chrome" },
      text: `Open [UICapsule on the Chrome Web Store](${siteConfig.listings.chromeWebStore}) and choose **Add to Chrome**. It updates itself from there. Edge, Brave and other Chromium browsers install it from there too.`,
      title: "Chrome",
    },
  ],
  installsNote: "Free. Sign in on uicapsule.com to save to your own references.",
  links: [
    { href: siteConfig.listings.chromeWebStore, label: "Chrome Web Store" },
    { href: extensionSource, label: "Source code" },
    ...trustLinks.slice(1),
  ],
  overview: [
    "Agents build better from a reference than from a description. The UICapsule extension saves what you see on the web as one, for a component you want built. Open the bar on any page, snap to an element or drag a box, mark it up and press Save.",
    "A reference keeps the screenshot or a short recording, your note, the page address and, for a picked element, its HTML and styles: computed values, the rules that change them on hover, focus and press, keyframes and fonts. That is what an agent builds from.",
    "Signed in, it lands in your own references, for the UICapsule agent or yours to build. Signed out, it's filed as a public request on our GitHub.",
  ],
  path: "/install/extension",
  shortcuts: [
    { label: "Capture a region", names: ["⌥⇧R", "Alt+Shift+R"] },
    { label: "Capture the visible area", names: ["⌥⇧V", "Alt+Shift+V"] },
    { label: "Open the bar", names: ["⌥⇧U", "Alt+Shift+U"] },
    { label: "Right-click", text: "Save this image, Save this video" },
  ],
  permissions: [
    {
      text: "Reads the tab you start a capture in, from the toolbar, a shortcut or the right-click menu, and no other.",
      title: "activeTab",
    },
    {
      text: "Runs the bar in that tab when you start a capture.",
      title: "scripting",
    },
    {
      text: "Adds **Save this image** and **Save this video** to the right-click menu.",
      title: "contextMenus",
    },
    {
      text: "Keeps your settings: attach video, include HTML.",
      title: "storage",
    },
    {
      text: `Sends what you save to ${siteHost}, with the account you're signed in to there.`,
      title: siteHost,
    },
    {
      text: "Optional, and off until you allow it in Settings: downloads a picked video that is served from another site.",
      title: "All sites",
    },
  ],
  steps: [
    {
      text: "Click the puzzle-piece icon in the toolbar and pin UICapsule, so it's one click away.",
      title: "Pin it",
    },
    {
      text: "On any page, press `⌥⇧R` (`Alt+Shift+R` on Windows and Linux), select what you want built and press **Save**.",
      title: "Save a reference",
    },
    {
      text: "It lands on your profile, where only you see it. Build it there with the UICapsule agent, or connect your own agent to the [MCP server](/install/mcp) and ask it to.",
      title: "Have it built",
    },
  ],
  title: "Browser extension",
};

/** `/install/mcp`, the install guide for the `/mcp` server. */
export const mcpPage = installPage(mcpGuide);

/** `/install/extension`, the install guide for the browser extension in `apps/extension`. */
export const extensionPage = installPage(extensionGuide);

/** `/install`, the index of the install guides. */
export const installIndexPage: ProsePage = {
  blocks: [
    h2(mcpGuide.title),
    p(`${mcpGuide.description} [Set up the MCP server](${mcpGuide.path}).`),
    h2(extensionGuide.title),
    p(`${extensionGuide.description} [Add the extension](${extensionGuide.path}).`),
    ...(listedOn.length === 0
      ? []
      : [
          h2("Plugins"),
          p(
            `The MCP server is also listed as a plugin, with the same tools and skills: ${listedOn.join(", ")}.`,
          ),
        ]),
  ],
  description: `Ways to bring ${siteConfig.name} into your tools: an MCP server for your coding agent, its plugin listings and a browser extension for saving references.`,
  heading: "Bring UICapsule into your tools.",
  path: "/install",
  sitemapPriority: 0.6,
  title: "Install",
};

/** Prose pages, in the order they should appear in a sitemap or llms.txt. */
export const prosePages: ProsePage[] = [
  aboutPage,
  installIndexPage,
  mcpPage,
  extensionPage,
  contactPage,
  privacyPage,
  termsPage,
];

/**
 * The request form: indexable and shareable, but a form, not prose, so it has
 * no Markdown twin and stays out of `prosePages`.
 */
export const requestPage: PageCopy = {
  description:
    "Pitch an interaction you want built. Accepted requests become UICapsule components.",
  path: "/request",
  title: "Request a component",
};

/** Every indexable page with copy of its own, each served a share card at `/card<path>`. */
export const sharePages: PageCopy[] = [...prosePages, requestPage];

/**
 * Routes that render HTML but carry no prose worth a full Markdown page. They
 * still need *a* Markdown representation: a URL that answers 200 to a browser
 * and 404 to an agent would be a lie about what exists.
 */
export const utilityPages: ProsePage[] = [
  {
    blocks: [
      {
        kind: "paragraph",
        text: "An interactive sign-in form: enter an email, then the code it receives; the same code signs a new address up. Accounts are optional — every component in the gallery is readable, installable, and downloadable without one.",
      },
    ],
    description: "Sign in to a UICapsule account.",
    heading: "Log in",
    path: "/auth/login",
    title: "Login",
  },
];

export const findPageByPath = (pathname: string) =>
  [...prosePages, ...utilityPages].find((page) => page.path === pathname) ?? null;
