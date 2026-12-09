import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { siteConfig } from "#/lib/site-config.ts";

import { inlineLinks } from "./inline-markup.ts";
import { notFoundRecoveryLinks } from "./markdown.ts";
import { agentEndpoints } from "./site-overview.ts";
import {
  headingIds,
  headingIdsFor,
  privacyPage,
  prosePages,
  rendersOutsideRouter,
  slugifyHeading,
  termsPage,
  utilityPages,
} from "./site-pages.ts";

import type { ProseBlock, ProseListItem, ProsePage } from "./site-pages.ts";

describe("rendersOutsideRouter", () => {
  test("App Router pages go through next/link", () => {
    for (const href of [
      "/",
      "/about",
      "/contact",
      "/terms",
      "/ui/liquid-orb",
      "/?category=motion",
      "/privacy#your-rights",
    ]) {
      assert.equal(rendersOutsideRouter(href), false, `${href} should be a router page`);
    }
  });

  test("route handlers need a plain anchor", () => {
    for (const href of [
      "/llms.txt",
      "/sitemap.xml",
      "/robots.txt",
      "/r/registry.json",
      "/index.md",
      "/privacy.md",
    ]) {
      assert.equal(rendersOutsideRouter(href), true, `${href} should bypass the router`);
    }
  });

  test("off-site hrefs and in-page anchors need a plain anchor", () => {
    for (const href of [
      "https://github.com/kyh/uicapsule",
      "mailto:uicapsule@kyh.io",
      "#how-to-contact-us",
    ]) {
      assert.equal(rendersOutsideRouter(href), true, `${href} should bypass the router`);
    }
  });

  test("a query string does not turn a page into a file", () => {
    assert.equal(rendersOutsideRouter("/?style=neo.brutalism"), false);
    assert.equal(rendersOutsideRouter("/llms.txt?v=2"), true);
  });
});

const blockTexts = (block: ProseBlock) => {
  switch (block.kind) {
    case "list": {
      return block.items.flatMap((item) => [item.label, item.text ?? ""]);
    }

    case "bullets": {
      return block.items;
    }

    case "table": {
      return [...block.columns, ...block.rows.flat()];
    }

    case "divider": {
      return [];
    }

    case "code":
    case "heading":
    case "paragraph": {
      return [block.text];
    }

    default: {
      const exhaustive: never = block;
      throw new Error(`Unknown prose block: ${JSON.stringify(exhaustive)}`);
    }
  }
};

const pageTexts = (page: ProsePage) => page.blocks.flatMap(blockTexts);

const hrefsOf = (items: ProseListItem[]) =>
  items.flatMap((item) => (item.href !== undefined && item.href !== "" ? [item.href] : []));

const pageHrefs = (page: ProsePage) => [
  ...page.blocks.flatMap((block) => (block.kind === "list" ? hrefsOf(block.items) : [])),
  ...pageTexts(page).flatMap((text) => inlineLinks(text).map((link) => link.href)),
];

describe("every linked href is classifiable", () => {
  const linked = [
    ...hrefsOf(notFoundRecoveryLinks),
    ...hrefsOf(agentEndpoints),
    ...[...prosePages, ...utilityPages].flatMap(pageHrefs),
  ];

  test("there are links to classify", () => {
    assert.ok(linked.length > 5, `expected several linked hrefs, got ${linked.length}`);
  });

  test("each is either a router path or an anchor href", () => {
    for (const href of linked) {
      const outside = rendersOutsideRouter(href);
      assert.equal(
        outside || href.startsWith("/"),
        true,
        `${href} is neither an absolute app path nor an off-site href`,
      );
    }
  });

  test("the agent endpoints are all route handlers", () => {
    for (const href of hrefsOf(agentEndpoints)) {
      assert.equal(rendersOutsideRouter(href), true, `${href} should bypass the router`);
    }
  });
});

describe("heading ids", () => {
  test("slug a heading the way GitHub-flavoured Markdown does", () => {
    assert.equal(
      slugifyHeading("Personal information we collect"),
      "personal-information-we-collect",
    );
    assert.equal(slugifyHeading("Tracking & Other Technologies"), "tracking--other-technologies");
    assert.equal(slugifyHeading("1. Accounts"), "1-accounts");
    assert.equal(
      slugifyHeading("5. Third-Party Services & Other Users"),
      "5-third-party-services--other-users",
    );
  });

  test("number a repeated heading, and skip ids already taken", () => {
    const blocks: ProseBlock[] = [
      { kind: "heading", text: "Retention" },
      { kind: "paragraph", text: "Copy." },
      { kind: "heading", level: 3, text: "Retention" },
      { kind: "heading", text: "Privacy Policy" },
    ];

    assert.deepEqual(headingIdsFor(blocks, ["privacy-policy"]), [
      "retention",
      undefined,
      "retention-1",
      "privacy-policy-1",
    ]);
  });

  test("a page's ids are unique and line up with its heading blocks", () => {
    for (const page of prosePages) {
      const ids = headingIds(page);
      assert.equal(ids.length, page.blocks.length);
      const present = ids.filter((id) => id !== undefined);
      assert.equal(new Set(present).size, present.length, `${page.path} repeats a heading id`);
      assert.equal(present.length, page.blocks.filter((block) => block.kind === "heading").length);
    }
  });

  test("every #anchor lands on a heading of the page it names", () => {
    const idsByPath = new Map(
      prosePages.map((page) => [page.path, new Set(headingIds(page).filter(Boolean))]),
    );

    for (const page of prosePages) {
      for (const href of pageHrefs(page)) {
        const hash = href.indexOf("#");

        if (hash === -1 || !(href.startsWith("#") || href.startsWith("/"))) {
          continue;
        }

        const target = hash === 0 ? page.path : href.slice(0, hash);
        const ids = idsByPath.get(target);
        assert.ok(ids, `${page.path} links ${href}, but ${target} is not a prose page`);
        assert.ok(
          ids.has(href.slice(hash + 1)),
          `${page.path} links ${href}, which has no heading`,
        );
      }
    }
  });
});

const sectionHeadings = (page: ProsePage) =>
  page.blocks.flatMap((block) =>
    block.kind === "heading" && block.level !== 3 ? [block.text] : [],
  );

const paragraphs = (page: ProsePage) =>
  page.blocks.flatMap((block) => (block.kind === "paragraph" ? [block.text] : []));

describe("the legal pages", () => {
  test("the privacy policy covers each subject, in order", () => {
    assert.equal(privacyPage.heading, "Privacy");
    assert.deepEqual(sectionHeadings(privacyPage), [
      "Browser extension",
      "What we collect",
      "What we don't do",
      "Why we use it",
      "Who helps us",
      "Cookies and local storage",
      "How long we keep it",
      "Your rights",
      "Your agent",
      "Age",
      "Changes",
    ]);
  });

  test("the terms cover each subject, in order", () => {
    assert.equal(termsPage.heading, "Terms");
    assert.deepEqual(sectionHeadings(termsPage), [
      "The service",
      "The components",
      "Your account",
      "What you save",
      "Requests and published components",
      "Your agent",
      "Fair use",
      "Our part",
      "Ending",
      "Changes and law",
    ]);
  });

  test("each opens with the date it was last updated and ends on a question for us", () => {
    for (const page of [privacyPage, termsPage]) {
      assert.match(paragraphs(page)[0] ?? "", /^Last updated [A-Z][a-z]+ \d{1,2}, \d{4}$/u);
      const last = page.blocks.at(-1);
      assert.equal(page.blocks.at(-2)?.kind, "divider", `${page.path} has no divider`);
      assert.ok(
        last?.kind === "paragraph" &&
          last.text.startsWith("Questions about") &&
          last.text.includes(siteConfig.email),
        `${page.path} does not end with the contact line`,
      );
    }
  });

  test("the extension's data use names the Chrome Web Store Limited Use policy", () => {
    assert.ok(
      paragraphs(privacyPage).some((text) => text.includes("Limited Use requirements")),
      "the store requires the Limited Use statement",
    );
  });

  test("no template leftovers survive", () => {
    for (const page of [privacyPage, termsPage]) {
      for (const text of pageTexts(page)) {
        for (const leftover of [
          /<mark>/u,
          /INSERT/u,
          /\{\{/u,
          /\[_\]/u,
          /\bCompany\b/u,
          /General Legal/u,
          /marked/iu,
        ]) {
          assert.ok(!leftover.test(text), `${page.path} still carries ${leftover}: ${text}`);
        }
      }
    }
  });

  test("they name the operator and the site's own contact address", () => {
    for (const page of [privacyPage, termsPage]) {
      const body = pageTexts(page).join(" ");
      assert.ok(body.includes("Kaiyu Hsu"), `${page.path} does not name Kaiyu Hsu`);
      assert.ok(body.includes(siteConfig.email), `${page.path} does not give ${siteConfig.email}`);
    }
  });

  test("every table row has one cell per column", () => {
    for (const page of [privacyPage, termsPage]) {
      for (const block of page.blocks) {
        if (block.kind === "table") {
          for (const row of block.rows) {
            assert.equal(row.length, block.columns.length, `${page.path}: ${row[0] ?? ""}`);
          }
        }
      }
    }
  });
});
