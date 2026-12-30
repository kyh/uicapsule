import { deriveAdditionalTags, sourceTags, discoveryTags } from "../references/discovery-tags.ts";
import type { Gateway } from "./providers.ts";
import type { SearchInput } from "./query.ts";
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { embeddingModel } from "@repo/service/search/embed";
import { testSearchStore } from "@repo/service/search/search-testing";
import { describeImage } from "@repo/service/search/visual";
import { galleryItem } from "./gallery-item.ts";
import { InvalidImageError, retrieveForAgent, retrieveByEmbedding } from "./service.ts";
import sharp from "sharp";
import { rewrite, searchInput } from "./query.ts";

import type { ComponentSummary } from "#/lib/references/component-schema.ts";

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

const fail = async () => await Promise.reject(new Error("unavailable"));

const offline = {
  embed: async () => await Promise.resolve([]),
  judge: async () => await Promise.resolve([]),
  rerankImages: false,
};

const select = await testSearchStore();

await select.write(
  catalog.map((item, i) => ({
    item: galleryItem({ ...item, addedAt: `2026-01-0${3 - i}` }),
    digest: item.slug,
  })),
);

const searchCatalog = async (input: Partial<SearchInput>) =>
  await retrieveForAgent(select, searchInput.parse(input), offline);

const slugs = (entries: { id: string }[]) => entries.map((entry) => entry.id);

describe("searchCatalog", () => {
  test("lists everything in catalog order for an empty query", async () => {
    assert.deepEqual(slugs(await searchCatalog({ limit: 10 })), [
      "volume-knob",
      "ios-volume-slider",
      "card-stack",
    ]);
  });

  test("ranks name hits above description hits", async () => {
    assert.deepEqual(slugs(await searchCatalog({ limit: 10, query: "slider" })), [
      "ios-volume-slider",
      "card-stack",
    ]);
  });

  test("ORs tokens so one missing synonym lowers rank instead of dropping", async () => {
    assert.deepEqual(slugs(await searchCatalog({ limit: 10, query: "rotary knob wheel" })), [
      "volume-knob",
    ]);
  });

  test("requires every requested tag", async () => {
    assert.deepEqual(slugs(await searchCatalog({ limit: 10, tags: ["controls", "minimal"] })), [
      "ios-volume-slider",
    ]);
  });

  test("honours the limit", async () => {
    const page = await searchCatalog({ limit: 1 });
    assert.equal(page.length, 1);
  });
});

test("rewrite keeps natural phrasing for embeddings and treats inferred styles as preferences", async () => {
  const input = searchInput.parse({ query: "minimal blue knob that bounces" });
  const plan = rewrite(input);
  assert.equal(plan.semantic, "minimal knob that bounces");
  assert.ok(plan.inferred.has("minimal"));
  assert.equal(plan.palette.length, 1);
  assert.ok(slugs(await searchCatalog(input)).includes("volume-knob"));
  assert.deepEqual(await searchCatalog({ installable: false }), []);
  assert.deepEqual(slugs(await searchCatalog({ limit: 1, offset: 1 })), ["ios-volume-slider"]);
});

test("color and image queries rank a similar cover first", async () => {
  const images = await testSearchStore();
  let image = "";

  const writeImage = async (background: string) => {
    const bytes = await sharp({ create: { background, channels: 3, height: 20, width: 20 } })
      .png()
      .toBuffer();

    const { visual, jpeg } = await describeImage(bytes);
    image = jpeg;
    await images.write([
      {
        item: galleryItem(component(background, "Dial", "Turn dial", ["controls"])),
        digest: background,
        visual,
      },
    ]);
  };

  await writeImage("blue");
  await writeImage("red");

  await Promise.all(
    [{ image }, { colors: ["#ff0000"] }, { query: "red" }].map(async (input) => {
      for (const results of [
        await retrieveForAgent(images, searchInput.parse(input), offline),
        await retrieveByEmbedding(images, searchInput.parse(input), offline.embed),
      ]) {
        assert.equal(results[0]?.id, "red");
      }
    }),
  );
});

test("a color preference cannot outrank the requested component", async () => {
  const store = await testSearchStore();

  const bytes = await sharp({
    create: { background: "#2864ee", channels: 3, height: 20, width: 20 },
  })
    .png()
    .toBuffer();

  const { visual } = await describeImage(bytes);

  await store.write([
    {
      item: galleryItem(component("background", "Waves", "A gradient", ["effects"])),
      digest: "1",
      visual,
    },
    {
      item: galleryItem(component("dial", "Temperature", "A rotary knob", ["controls"])),
      digest: "2",
    },
  ]);

  const input = searchInput.parse({ query: "blue knob" });
  const [agent] = await retrieveForAgent(store, input, offline);
  const [embedded] = await retrieveByEmbedding(store, input, offline.embed);
  assert.equal(agent?.id, "dial");
  assert.equal(embedded?.id, "dial");
});

test("rejects invalid images, unsupported colors, and unknown tags", async () => {
  for (const input of [
    { image: "https://example.org/a.png" },
    { colors: ["red"] },
    { tags: ["invented"] },
  ]) {
    assert.equal(searchInput.safeParse(input).success, false);
  }

  await assert.rejects(searchCatalog({ image: "data:image/jpeg;base64,YQ==" }), InvalidImageError);
});

test("semantic retrieval and batch judging respect the SQL candidate set and pagination", async () => {
  const vectors = await testSearchStore();

  await vectors.write(
    catalog.map((item) => {
      const embedding = Array.from({ length: 256 }, (_, i) => Number(i === 0));

      return { item: galleryItem(item), digest: item.slug, embedding, embeddingModel };
    }),
  );

  const lookup = vectors;
  const input = searchInput.parse({ limit: 1, query: "music", tags: ["controls"] });
  const calls: number[] = [];

  const results = await retrieveForAgent(lookup, input, {
    ...offline,
    embed: async () =>
      await Promise.resolve([Array.from({ length: 256 }, (_, i) => Number(i === 0))]),
    judge: async (_query, candidates) => {
      calls.push(candidates.length);

      return await Promise.resolve(
        candidates.map((item) => (item.name === "iOS Volume Slider" ? 4 : 0)),
      );
    },
  });

  assert.deepEqual(calls, [2]);
  assert.deepEqual(slugs(results), ["ios-volume-slider"]);
  assert.equal(results[0]?.total, 2);

  const fallback = await retrieveForAgent(
    lookup,
    { ...input, query: "slider" },
    { ...offline, embed: fail, judge: fail },
  );

  assert.deepEqual(slugs(fallback), ["ios-volume-slider"]);
});

test("round does not match background", async () => {
  const fixture = await testSearchStore();
  await fixture.write([
    {
      item: galleryItem(component("background", "Background", "Stars", ["effects"])),
      digest: "initial",
    },
  ]);
  const entries = await retrieveForAgent(fixture, searchInput.parse({ query: "round" }), offline);
  assert.deepEqual(entries, []);
});

test("sync replaces metadata, tags, palettes and previews and prunes stale components", async () => {
  const store = await testSearchStore();
  const item = component("example", "Example", "First description", ["controls"]);
  await store.write([
    {
      item: galleryItem(item),
      digest: "first",
      jpeg: "sample",
      visual: {
        grid: Array.from({ length: 64 }, () => [0, 0, 0]),
        palette: [{ color: [0, 0, 0], weight: 1 }],
      },
    },
  ]);
  const black = searchInput.parse({ colors: ["#000000"] });
  assert.deepEqual(slugs(await retrieveForAgent(store, black, offline)), ["example"]);
  assert.deepEqual(await store.previews(["example"]), new Map([["example", "sample"]]));
  await store.write([{ item: galleryItem({ ...item, tags: ["navigation"] }), digest: "second" }]);
  assert.deepEqual(await store.digests(), new Map([["example", "second"]]));
  assert.deepEqual(await store.previews(["example"]), new Map());
  assert.deepEqual(await retrieveForAgent(store, black, offline), []);
  assert.deepEqual(
    await retrieveForAgent(store, searchInput.parse({ tags: ["controls"] }), offline),
    [],
  );
  await store.remove(["example"]);
  assert.deepEqual(await store.digests(), new Map());
});

test("OpenAI descriptions drive retrieval without mixing incompatible embeddings", async () => {
  const store = await testSearchStore();
  const vector = Array.from({ length: 256 }, (_, i) => Number(i === 0));
  const source = component("match", "Instrument", "A rotary control", ["controls", "sliders"]);
  await store.write([
    { item: galleryItem(source), digest: "a", embedding: vector, embeddingModel },
    { item: galleryItem({ ...source, slug: "legacy" }), digest: "b", embedding: vector },
  ]);
  const texts: string[][] = [];

  const results = await retrieveForAgent(
    store,
    searchInput.parse({ query: "a radio", tags: ["controls"] }),
    {
      ...offline,
      analyze: async () =>
        await Promise.resolve({ colors: [], description: "audio dial", tags: [] }),
      embed: async (inputs) => {
        texts.push(inputs);

        return await Promise.resolve([vector]);
      },
    },
  );

  assert.deepEqual(texts, [["audio dial"]]);
  assert.deepEqual(slugs(results), ["match"]);
});

test("explicit tags constrain a rewrite even if it suggests a different component", async () => {
  const results = await retrieveForAgent(
    select,
    searchInput.parse({ query: "slider", tags: ["cards-grids"] }),
    {
      ...offline,
      analyze: async () =>
        await Promise.resolve({ colors: [], description: "A music slider", tags: ["controls"] }),
    },
  );

  assert.deepEqual(slugs(results), ["card-stack"]);
});

test("screenshot descriptions give the reranker context without requiring preview uploads", async () => {
  const image = await sharp({ create: { background: "blue", channels: 3, height: 20, width: 20 } })
    .png()
    .toBuffer();

  const intents: string[] = [];

  const results = await retrieveForAgent(
    select,
    searchInput.parse({ image: `data:image/png;base64,${image.toString("base64")}` }),
    {
      ...offline,
      analyze: async () =>
        await Promise.resolve({ colors: [], description: "Volume control", tags: ["controls"] }),
      judge: async (query) => {
        intents.push(query);

        return await Promise.resolve([0, 4]);
      },
    },
  );

  assert.deepEqual(intents, ["Volume control"]);
  assert.equal(results[0]?.id, "ios-volume-slider");
});

test("source and generated tags reach strict filters, counts and soft ranking", async () => {
  const original = discoveryTags({
    description: "Drag to control a dial.",
    name: "iOS knob",
    tags: ["controls"],
  });

  const signals = sourceTags([
    { code: "const x = useSpring(0); return <svg />;", path: "dial.tsx" },
  ]);

  const extra = deriveAdditionalTags(original, signals, [
    "glass",
    "ios",
    "data",
    "webgl",
    "unknown",
  ]);

  assert.deepEqual(extra.toSorted(), ["glass", "spring", "svg"]);
  const store = await testSearchStore();
  await store.write([
    { item: galleryItem(component("basic", "Basic", "Knob", original)), digest: "1" },
    {
      additionalTags: extra,
      item: galleryItem(component("special", "Special", "Knob", original)),
      digest: "2",
    },
  ]);
  assert.deepEqual(await store.additionalTags(), { special: extra });

  const run = async (input: Partial<SearchInput>) =>
    slugs(await retrieveForAgent(store, searchInput.parse(input), offline));

  assert.deepEqual(await run({ tags: ["drag", "ios", "spring", "glass", "svg"] }), ["special"]);
  assert.deepEqual(await run({ query: "ios spring glass" }), ["special", "basic"]);
  assert.deepEqual(
    [...rewrite(searchInput.parse({ query: "long press glassy shader momentum" })).inferred],
    ["long-press", "glass", "shaders", "inertia"],
  );
});

const axis = (i: number) => Array.from({ length: 256 }, (_, j) => Number(j === i));

const free = async (
  store: typeof select,
  input: Partial<SearchInput>,
  embed: Gateway["embed"] = offline.embed,
) => slugs(await retrieveByEmbedding(store, searchInput.parse(input), embed));

describe("embedding search", () => {
  test("keeps keyword ranking, strict tags, paging and exact names without a model", async () => {
    assert.deepEqual(await free(select, { limit: 10 }), [
      "volume-knob",
      "ios-volume-slider",
      "card-stack",
    ]);
    assert.deepEqual(await free(select, { limit: 10, query: "slider" }), [
      "ios-volume-slider",
      "card-stack",
    ]);
    assert.deepEqual(await free(select, { query: "slider", tags: ["cards-grids"] }), [
      "card-stack",
    ]);
    assert.deepEqual(await free(select, { limit: 1, offset: 1, query: "slider" }), ["card-stack"]);
    assert.deepEqual(await free(select, { query: "card stack" }), ["card-stack"]);
  });

  test("fuses keyword and embedding ranks so agreement wins", async () => {
    const store = await testSearchStore();

    await store.write([
      {
        item: galleryItem(component("words", "Dial", "A rotary dial", ["controls"])),
        digest: "1",
        embedding: axis(1),
        embeddingModel,
      },
      {
        item: galleryItem(component("meaning", "Volume", "Turn it up", ["controls"])),
        digest: "2",
        embedding: axis(0),
        embeddingModel,
      },
      {
        item: galleryItem(component("both", "Dial pad", "A dial that clicks", ["controls"])),
        digest: "3",
        embedding: axis(0),
        embeddingModel,
      },
    ]);

    const results = await free(
      store,
      { query: "loud dial" },
      async () => await Promise.resolve([axis(0)]),
    );

    assert.equal(results[0], "both");
    assert.deepEqual(results.toSorted(), ["both", "meaning", "words"]);
  });

  test("embeds each query once and retries after a failure", async () => {
    const texts: string[] = [];

    const embed = async (inputs: string[]) => {
      texts.push(...inputs);

      return await Promise.resolve([axis(0)]);
    };

    await free(select, { query: "cached query" }, embed);
    await free(select, { offset: 1, query: "cached query", tags: ["controls"] }, embed);
    assert.deepEqual(texts, ["cached query"]);

    await free(select, { query: "flaky query" }, fail);
    await free(select, { query: "flaky query" }, embed);
    assert.deepEqual(texts, ["cached query", "flaky query"]);

    await free(select, { query: "Glass menus #ff0000" }, embed);
    assert.deepEqual(texts.at(-1), "glass menus");
  });
});
