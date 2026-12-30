import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { galleryResultSchema } from "@repo/mcp-app/gallery-schema";

import {
  componentDetail,
  galleryEntry,
  INLINE_SOURCE_MAX_BYTES,
  listNewest,
  ownAccount,
  parseEntryId,
  publicReferenceEntry,
  publishedEntry,
  referenceEntry,
  searchEntries,
  searchResultSchema,
  uiDetailsSchema,
} from "./mcp-catalog.ts";

import type { Reference } from "@repo/contract/reference/reference-contract";

import type { ComponentSummary } from "#/lib/references/component-schema.ts";
import { forwardCommand } from "#/lib/references/upstream.ts";

const component = (slug: string, name: string, description: string, tags: string[]) =>
  ({
    addedAt: "2026-01-01",
    description,
    name,
    slug,
    tags,
    type: "local",
  }) satisfies ComponentSummary;

const catalog: ComponentSummary[] = [
  component("volume-knob", "Volume Knob", "A skeuomorphic rotary dial.", [
    "controls",
    "skeuomorphism",
  ]),
  component("ios-volume-slider", "iOS Volume Slider", "Rubber-band slider.", [
    "controls",
    "minimal",
  ]),
  component("card-stack", "Card Stack", "Swipe cards with a slider-like drag.", [
    "cards-grids",
    "minimal",
  ]),
];

const ids = ({ results }: { results: { id: string }[] }) => results.map((entry) => entry.id);

const searchCatalog = (
  components: ComponentSummary[],
  query: Parameters<typeof searchEntries>[1],
) => searchEntries(components.map(galleryEntry), query);

const reference = (id: string, name: string, createdAt: string, extra: Partial<Reference> = {}) =>
  ({
    author: null,
    builds: [],
    createdAt: new Date(createdAt),
    description: "",
    files: [],
    id,
    links: [],
    name,
    post: null,
    source: null,
    status: "ready",
    tags: [],
    visibility: "private",
    visualDescription: null,
    visualTags: [],
    ...extra,
  }) satisfies Reference;

const published = (slug: string, visibility: "private" | "public") => ({
  description: "A dial someone published.",
  handle: "maker",
  name: `Maker ${slug}`,
  path: `/u/maker/${slug}`,
  previewUrl: `https://preview.example.com/preview-frame/u/maker/${slug}?key=secret`,
  slug,
  tags: ["controls"],
  updatedAt: new Date("2026-02-01"),
  visibility,
});

describe("searchEntries over the gallery", () => {
  test("lists everything in catalog order for an empty query", () => {
    assert.deepEqual(ids(searchCatalog(catalog, { limit: 10 })), [
      "volume-knob",
      "ios-volume-slider",
      "card-stack",
    ]);
  });

  test("ranks name hits above description hits", () => {
    assert.deepEqual(ids(searchCatalog(catalog, { limit: 10, query: "slider" })), [
      "ios-volume-slider",
      "card-stack",
    ]);
  });

  test("ORs tokens so one missing synonym lowers rank instead of dropping", () => {
    assert.deepEqual(ids(searchCatalog(catalog, { limit: 10, query: "rotary knob wheel" })), [
      "volume-knob",
    ]);
  });

  test("requires every requested tag", () => {
    assert.deepEqual(ids(searchCatalog(catalog, { limit: 10, tags: ["controls", "minimal"] })), [
      "ios-volume-slider",
    ]);
  });

  test("honours the limit, and counts every match", () => {
    const found = searchCatalog(catalog, { limit: 1 });

    assert.equal(found.results.length, 1);
    assert.equal(found.total, catalog.length);
  });

  test("returns what the gallery view parses", () => {
    const result = galleryResultSchema.parse(searchCatalog(catalog, { limit: 10 }));
    assert.equal(result.results.length, catalog.length);
  });

  test("gives a video cover its still as the poster", () => {
    const [knob] = searchCatalog([{ ...(catalog[0] ?? assert.fail()), cover: "knob/knob.mp4" }], {
      limit: 1,
    }).results;

    assert.equal(knob?.cover?.type, "video");
    assert.ok(knob?.cover?.type === "video" && knob.cover.poster.endsWith("/knob/knob.jpg"));
    assert.ok(knob.cover.url.endsWith("/knob/knob.mp4"));
  });

  test("leaves the cover out for a component without one", () => {
    assert.equal(searchCatalog(catalog, { limit: 1 }).results[0]?.cover, undefined);
  });
});

describe("searchEntries across components and references", () => {
  const entries = [
    ...catalog.map(galleryEntry),
    publishedEntry(published("dial", "public")),
    referenceEntry(reference("0123456789abcdef", "Stripe date picker", "2026-03-01")),
  ];

  test("lists every kind together, newest first", () => {
    assert.deepEqual(ids(searchEntries(entries, { limit: 10 })), [
      "ref_0123456789abcdef",
      "@maker/dial",
      "volume-knob",
      "ios-volume-slider",
      "card-stack",
    ]);
  });

  test("keeps to one kind when asked", () => {
    assert.deepEqual(ids(searchEntries(entries, { kind: "capture", limit: 10 })), [
      "ref_0123456789abcdef",
    ]);
    assert.equal(
      searchEntries(entries, { kind: "component", limit: 10 }).results.every(
        (entry) => entry.kind === "component",
      ),
      true,
    );
  });

  test("ranks a reference against components by the same words", () => {
    assert.deepEqual(ids(searchEntries(entries, { limit: 10, query: "picker" })), [
      "ref_0123456789abcdef",
    ]);
  });

  test("returns what the gallery view parses", () => {
    const result = galleryResultSchema.parse(searchEntries(entries, { limit: 10 }));
    assert.deepEqual(
      result.results.map((entry) => entry.kind),
      ["capture", "component", "component", "component", "component"],
    );
  });

  test("matches search_ui's declared output schema", () => {
    const found = searchEntries(entries, { limit: 10 });

    assert.ok(searchResultSchema.safeParse({ ...found, signedIn: false }).success);
  });

  test("gives every kind of result what get_ui_details declares", () => {
    for (const entry of entries) {
      assert.ok(uiDetailsSchema.safeParse(entry).success, entry.id);
    }
  });
});

describe("galleryEntry", () => {
  test("gives a local component its shadcn install command", () => {
    const entry = galleryEntry(catalog[0] ?? assert.fail());
    assert.match(entry.install ?? "", /^npx shadcn@latest add .+\/r\/volume-knob\.json$/u);
    assert.equal(entry.sourceUrl, null);
  });

  test("points a remote component at its source instead", () => {
    const entry = galleryEntry({
      addedAt: "2026-01-01",
      description: "Hosted elsewhere.",
      iframeUrl: "https://example.com/embed",
      name: "Elsewhere",
      slug: "elsewhere",
      sourceUrl: "https://example.com/source",
      tags: ["pages"],
      type: "remote",
    });

    assert.deepEqual(
      { install: entry.install, sourceUrl: entry.sourceUrl },
      { install: null, sourceUrl: "https://example.com/source" },
    );
  });
});

describe("publishedEntry", () => {
  test("links a public component to its page", () => {
    const entry = publishedEntry(published("dial", "public"));
    assert.equal(entry.id, "@maker/dial");
    assert.match(entry.url, /\/u\/maker\/dial$/u);
  });

  test("links a private one, which only its owner finds, to its keyed preview", () => {
    assert.match(publishedEntry(published("dial", "private")).url, /key=secret$/u);
  });
});

describe("referenceEntry", () => {
  test("opens at /ui/ref_<id> beside the components, with its first image as the cover", () => {
    const entry = referenceEntry(
      reference("0123456789abcdef", "Picker", "2026-03-01", {
        files: [
          { contentType: "image/png", name: "a.png", url: "https://assets.example.com/a.png" },
        ],
      }),
    );

    assert.equal(entry.id, "ref_0123456789abcdef");
    assert.match(entry.url, /\/ui\/ref_0123456789abcdef$/u);
    assert.deepEqual(entry.cover, { type: "image", url: "https://assets.example.com/a.png" });
    assert.equal(entry.build, "saved");
    assert.equal(entry.by, null);
    assert.equal(entry.visibility, "private");
  });

  test("names whose a public one is, and whether it has been built", () => {
    const {
      author,
      createdAt,
      description,
      files,
      id,
      links,
      name,
      tags,
      visualDescription,
      visualTags,
    } = reference("0123456789abcdef", "Picker", "2026-03-01");

    const entry = publicReferenceEntry({
      author,
      builds: [{ name: "Picker", path: "/u/maker/picker" }],
      createdAt,
      description,
      files,
      handle: "maker",
      id,
      links,
      name,
      ratio: null,
      source: null,
      tags,
      visualDescription,
      visualTags,
    });

    assert.equal(entry.id, "ref_0123456789abcdef");
    assert.equal(entry.by, "maker");
    assert.equal(entry.build, "built");
    assert.equal(entry.visibility, "public");
  });
});

test("a mineOnly search answers with the account's username and agent builds left", () => {
  const account = ownAccount({
    builds: { left: 2, perMonth: 3, resetsAt: new Date("2027-01-01T00:00:00Z") },
    username: "maker",
  });

  const answer = { account, results: [], signedIn: true, total: 0 };

  assert.deepEqual(searchResultSchema.parse(answer).account, {
    builds: { left: 2, perMonth: 3, resetsAt: "2027-01-01T00:00:00.000Z" },
    username: "maker",
  });
});

describe("parseEntryId", () => {
  test("tells a reference, a published component and a gallery slug apart", () => {
    assert.deepEqual(parseEntryId("ref_0123456789abcdef"), {
      id: "0123456789abcdef",
      kind: "capture",
    });
    assert.deepEqual(parseEntryId("@maker/dial"), {
      handle: "maker",
      kind: "published",
      slug: "dial",
    });
    assert.deepEqual(parseEntryId("card-stack"), { kind: "gallery", slug: "card-stack" });
  });

  test("still takes a reference's bare id, as older build prompts carry it", () => {
    assert.deepEqual(parseEntryId("0123456789abcdef"), {
      id: "0123456789abcdef",
      kind: "capture",
    });
  });
});

describe("listNewest", () => {
  const account = [
    publishedEntry(published("audio", "private")),
    referenceEntry(reference("0123456789abcdef", "Audio picker", "2026-03-01")),
  ];

  const featured = ["card-stack", "ios-volume-slider"].map((slug) =>
    galleryEntry(catalog.find((item) => item.slug === slug) ?? assert.fail()),
  );

  test("merges both newest first and keeps the gallery's own order", () => {
    const later = galleryEntry({ ...(catalog[0] ?? assert.fail()), addedAt: "2026-02-15" });
    const found = listNewest([later, ...featured], account, { limit: 10 });

    assert.deepEqual(ids(found), [
      "ref_0123456789abcdef",
      "volume-knob",
      "@maker/audio",
      "card-stack",
      "ios-volume-slider",
    ]);
    assert.equal(found.total, 5);
  });

  test("keeps the account's entries to the kind and tags asked for", () => {
    assert.deepEqual(ids(listNewest([], account, { kind: "component", limit: 10 })), [
      "@maker/audio",
    ]);
    assert.deepEqual(ids(listNewest([], account, { limit: 10, tags: ["controls"] })), [
      "@maker/audio",
    ]);
  });
});

const registry = (content: string) => ({
  dependencies: ["motion"],
  devDependencies: [],
  files: [{ content, path: "/knob.tsx", target: "uicapsule/volume-knob/knob.tsx" }],
});

describe("componentDetail", () => {
  const knob = component("volume-knob", "Volume Knob", "A dial.", ["controls"]);

  const install = /npx shadcn@latest add https:\/\/[^ ]+\/r\/volume-knob\.json/u;

  test("inlines source up to the limit", () => {
    const content = "a".repeat(INLINE_SOURCE_MAX_BYTES);
    const detail = componentDetail(knob, registry(content));

    assert.ok("files" in detail);
    assert.equal(detail.files[0]?.content, content);
    assert.match(detail.guidance, install);
  });

  test("lists larger source without its content, with the command that pulls it", () => {
    const detail = componentDetail(knob, registry("a".repeat(INLINE_SOURCE_MAX_BYTES + 1)));

    assert.ok("files" in detail);
    assert.deepEqual(detail.files, [
      {
        bytes: INLINE_SOURCE_MAX_BYTES + 1,
        content: null,
        path: "/knob.tsx",
        target: "uicapsule/volume-knob/knob.tsx",
      },
    ]);
    assert.deepEqual(detail.dependencies, ["motion"]);
    assert.match(detail.guidance, install);
  });

  test("installs an upstream component's items through us, without our source", () => {
    const upstream = {
      item: "ui/knob",
      registries: { ui: "ada/ui" },
      url: "https://ada.example/ui",
    };

    const detail = componentDetail({ ...knob, upstream }, registry("ours"));

    assert.equal(detail.install, forwardCommand("volume-knob", "ui/knob"));
    assert.equal(detail.sourceUrl, upstream.url);
    assert.ok(!("files" in detail));
    assert.ok("registries" in detail);
    assert.deepEqual(detail.registries, { ui: "ada/ui" });
  });
});
