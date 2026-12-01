import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  absoluteUrl,
  notFoundRecoveryLinks,
  renderComponentMarkdown,
  renderHomeMarkdown,
  renderNotFoundMarkdown,
  renderProsePageMarkdown,
} from "./markdown.ts";
import { mcpClaudeCodeCommand, mcpConfigJson } from "./mcp-install-prompt.ts";
import {
  aboutPage,
  contactPage,
  mcpPage,
  privacyPage,
  prosePages,
  termsPage,
  utilityPages,
} from "./site-pages.ts";

import type { ContentComponentSummary } from "#/lib/content/content-schema.ts";
import type { ProseBlock } from "./site-pages.ts";

const localComponent: ContentComponentSummary = {
  addedAt: "2026-01-02",
  authors: [{ avatarUrl: "https://kyh.io/avatar.png", name: "Kaiyu Hsu", url: "https://kyh.io" }],
  category: "mobile",
  description: "A springy Dynamic Island interaction with ring and timer states.",
  name: "Dynamic Island",
  slug: "dynamic-island",
  tags: ["effects", "minimal"],
  type: "local",
};

const bareComponent: ContentComponentSummary = {
  addedAt: "2026-01-01",
  description: "A vertical feed of cards.",
  name: "Feed",
  slug: "feed",
  tags: ["cards-grids"],
  type: "local",
};

const remoteComponent: ContentComponentSummary = {
  addedAt: "2026-01-03",
  description: "A component hosted elsewhere.",
  iframeUrl: "https://example.com/embed",
  name: "Elsewhere",
  slug: "elsewhere",
  sourceUrl: "https://example.com/source",
  tags: ["pages"],
  type: "remote",
};

describe("absoluteUrl", () => {
  test("leaves absolute, mailto and in-page anchor URLs alone", () => {
    assert.equal(absoluteUrl("https://example.com/x"), "https://example.com/x");
    assert.equal(absoluteUrl("mailto:a@b.c"), "mailto:a@b.c");
    assert.equal(absoluteUrl("#how-to-contact-us"), "#how-to-contact-us");
  });

  test("prefixes site-relative paths with the site origin", () => {
    assert.match(absoluteUrl("/about"), /^https?:\/\/[^/]+\/about$/u);
  });
});

describe("renderProsePageMarkdown", () => {
  test("opens with a single H1 and a blockquote summary", () => {
    const body = renderProsePageMarkdown(aboutPage);
    assert.equal(body.startsWith(`# ${aboutPage.heading}\n`), true);
    assert.deepEqual(body.match(/^# /gmu), ["# "]);
    assert.ok(
      body.includes(`> ${aboutPage.description}`),
      `should contain > ${aboutPage.description}`,
    );
  });

  test("renders headings, paragraphs and linked list items", () => {
    const body = renderProsePageMarkdown(contactPage);
    assert.ok(body.includes("## Channels"), 'should contain "## Channels"');
    assert.ok(
      body.includes("[uicapsule@kyh.io](mailto:uicapsule@kyh.io)"),
      'should contain "[uicapsule@kyh.io](mailto:uicapsule@kyh.io)"',
    );
    assert.ok(body.includes("GitHub issues"), 'should contain "GitHub issues"');
  });

  test("links the inline phrase a paragraph names", () => {
    const body = renderProsePageMarkdown(aboutPage);
    assert.ok(
      body.includes(`[request it](${absoluteUrl("/request")})`),
      "should link the /request phrase",
    );
  });

  test("keeps bold and code, and takes inline site links absolute", () => {
    const body = renderProsePageMarkdown(termsPage);
    assert.ok(body.includes("2.1 **License.**"), "should keep a bold lead-in");
    assert.ok(
      body.includes(`[www.uicapsule.com/privacy](${absoluteUrl("/privacy")})`),
      "should link the Privacy Policy absolutely",
    );
    assert.ok(
      body.includes(`(${absoluteUrl("/privacy#tracking--other-technologies")})`),
      "should keep the fragment on a cross-page anchor",
    );
  });

  test("leaves the privacy index on in-page anchors", () => {
    const body = renderProsePageMarkdown(privacyPage);
    assert.ok(
      body.includes("- [Personal information we collect](#personal-information-we-collect)"),
      "should index the first section by its anchor",
    );
    assert.ok(
      body.includes("- [Notice to European users](#notice-to-european-users)"),
      "should index the last section by its anchor",
    );
  });

  test("renders subsections, tables and dividers", () => {
    const body = renderProsePageMarkdown(privacyPage);
    assert.ok(body.includes("\n## Retention\n"), "should render a section as H2");
    assert.ok(body.includes("\n### Retention\n"), "should render a subsection as H3");
    assert.ok(
      body.includes(
        '| Personal Information ("PI") we collect | CCPA statutory category | Purposes |',
      ),
      "should render the CCPA table's header row",
    );
    assert.ok(body.includes("| --- | --- | --- | --- | --- |"), "should separate the header");
    assert.ok(
      body.includes("| Purpose | Categories of personal information involved | Legal basis |"),
      "should render the legal-bases table's header row",
    );
    assert.equal(body.match(/^---$/gmu)?.length, 2, "the credit's divider and the footer rule");
  });

  test("escapes a pipe inside a table cell", () => {
    const table: ProseBlock = { columns: ["A", "B"], kind: "table", rows: [["x | y", "z"]] };
    const body = renderProsePageMarkdown({ ...termsPage, blocks: [table] });
    assert.ok(body.includes(String.raw`| x \| y | z |`), "should escape the pipe");
  });

  test("gives each legal page a single H1", () => {
    for (const page of [privacyPage, termsPage]) {
      assert.deepEqual(renderProsePageMarkdown(page).match(/^# /gmu), ["# "]);
    }
  });

  test("ends with a newline and links back to the discovery surfaces", () => {
    const body = renderProsePageMarkdown(privacyPage);
    assert.equal(body.endsWith("\n"), true);
    assert.ok(body.includes("/llms.txt"), 'should contain "/llms.txt"');
    assert.ok(body.includes("/sitemap.xml"), 'should contain "/sitemap.xml"');
  });

  test("fences the MCP install snippets so agents can copy them verbatim", () => {
    const body = renderProsePageMarkdown(mcpPage);
    assert.ok(body.includes(`\`\`\`sh\n${mcpClaudeCodeCommand}\n\`\`\``));
    assert.ok(body.includes(`\`\`\`json\n${mcpConfigJson}\n\`\`\``));
  });

  test("gives every registered page a non-trivial body", () => {
    for (const page of [...prosePages, ...utilityPages]) {
      const body = renderProsePageMarkdown(page);
      assert.ok(body.includes(`# ${page.heading}`), `should contain # ${page.heading}`);
      assert.ok(body.length > 100, "expected > 100");
    }
  });
});

const blockText = (block: ProseBlock) => {
  switch (block.kind) {
    case "list": {
      return block.items.map((item) => `${item.label} ${item.text ?? ""}`).join(" ");
    }

    case "bullets": {
      return block.items.join(" ");
    }

    case "table": {
      return [...block.columns, ...block.rows.flat()].join(" ");
    }

    case "divider": {
      return "";
    }

    case "code":
    case "heading":
    case "paragraph": {
      return block.text;
    }

    default: {
      const exhaustive: never = block;
      throw new Error(`Unknown prose block: ${JSON.stringify(exhaustive)}`);
    }
  }
};

const textLength = (page: (typeof prosePages)[number]) =>
  page.blocks.map(blockText).join(" ").length;

describe("trust anchor pages", () => {
  for (const page of [contactPage, privacyPage, termsPage]) {
    test(`${page.path} carries real content`, () => {
      assert.ok(
        textLength(page) > 500,
        `${page.path} has only ${textLength(page)} characters of prose`,
      );
    });
  }
});

describe("renderHomeMarkdown", () => {
  const body = renderHomeMarkdown([localComponent, bareComponent]);

  test("carries the when-to-use guidance an agent needs to route to this site", () => {
    assert.ok(body.includes("## When to use this"), 'should contain "## When to use this"');
    assert.ok(body.includes("Not a fit"), 'should contain "Not a fit"');
  });

  test("advertises the machine-readable endpoints", () => {
    assert.ok(body.includes("/r/registry.json"), 'should contain "/r/registry.json"');
    assert.ok(body.includes("Accept: text/markdown"), 'should contain "Accept: text/markdown"');
  });

  test("lists every component with a link, description and tags", () => {
    assert.ok(body.includes("## Components (2)"), 'should contain "## Components (2)"');
    assert.ok(body.includes("[Dynamic Island]("), 'should contain "[Dynamic Island]("');
    assert.ok(
      body.includes("A springy Dynamic Island interaction"),
      'should contain "A springy Dynamic Island interaction"',
    );
    assert.ok(body.includes("tags: effects, minimal"), 'should contain "tags: effects, minimal"');
    assert.ok(body.includes("[Feed]("), 'should contain "[Feed]("');
  });

  test("exposes the filter taxonomy so an agent can build a filtered URL", () => {
    assert.ok(body.includes("**Elements**"), 'should contain "**Elements**"');
    assert.ok(body.includes("**Styles**"), 'should contain "**Styles**"');
    assert.ok(
      body.includes("?element=controls&style=skeuomorphism"),
      'should contain "?element=controls&style=skeuomorphism"',
    );
  });
});

describe("renderComponentMarkdown", () => {
  test("describes a local component and how to install it", () => {
    const body = renderComponentMarkdown(localComponent, ["/preview.tsx", "/dynamic-island.tsx"]);
    assert.ok(body.includes("# Dynamic Island"), 'should contain "# Dynamic Island"');
    assert.ok(body.includes("npx shadcn@latest add"), 'should contain "npx shadcn@latest add"');
    assert.ok(body.includes("/r/dynamic-island.json"), 'should contain "/r/dynamic-island.json"');
    assert.ok(body.includes("## Files (2)"), 'should contain "## Files (2)"');
    assert.ok(body.includes("`/preview.tsx`"), 'should contain "`/preview.tsx`"');
    assert.ok(
      body.includes("[Kaiyu Hsu](https://kyh.io)"),
      'should contain "[Kaiyu Hsu](https://kyh.io)"',
    );
  });

  test("quotes the description and omits files when a component has none", () => {
    const body = renderComponentMarkdown(bareComponent, []);
    assert.ok(body.includes("> A vertical feed of cards."), "should quote the description");
    assert.ok(!body.includes("## Files"), 'should not contain "## Files"');
  });

  test("points a remote component at its original author", () => {
    const body = renderComponentMarkdown(remoteComponent, []);
    assert.ok(
      body.includes("https://example.com/embed"),
      'should contain "https://example.com/embed"',
    );
    assert.ok(
      body.includes("https://example.com/source"),
      'should contain "https://example.com/source"',
    );
    assert.ok(!body.includes("npx shadcn"), 'should not contain "npx shadcn"');
  });
});

describe("renderNotFoundMarkdown", () => {
  const body = renderNotFoundMarkdown("/does-not-exist");

  test("names the path that failed", () => {
    assert.ok(body.includes("# 404"), 'should contain "# 404"');
    assert.ok(body.includes("`/does-not-exist`"), 'should contain "`/does-not-exist`"');
  });

  test("hands the agent every recovery surface", () => {
    for (const link of notFoundRecoveryLinks) {
      assert.ok(body.includes(link.label), "should contain link.label");
    }

    assert.ok(body.includes("/llms.txt"), 'should contain "/llms.txt"');
    assert.ok(body.includes("/sitemap.xml"), 'should contain "/sitemap.xml"');
  });
});
