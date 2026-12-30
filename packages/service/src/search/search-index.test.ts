import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { reference } from "@repo/db/drizzle-schema-reference";
import { newReferenceId } from "@repo/contract/reference/reference-schema";
import { eq } from "drizzle-orm";

import {
  deleteOwnComponent,
  setVisibility,
  upsertComponent,
} from "../reference/component-store.ts";
import { insertReference } from "../reference/reference-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { embeddingModel } from "./embed.ts";
import { indexReference } from "./index-reference.ts";
import { catalogSearch } from "./search-store.ts";
import type { SearchScope } from "./search-store.ts";
import { syncEntries } from "./sync-entries.ts";

const axis = (at: number) => Array.from({ length: 256 }, (_, index) => Number(index === at));

const embedding = (at = 0) => {
  const texts: string[] = [];

  const embed = async (input: string[]) => {
    texts.push(...input);

    return await Promise.resolve(input.map(() => axis(at)));
  };

  return { indexing: { embed, enabled: true }, texts };
};

const down = {
  embed: async () => await Promise.reject(new Error("gateway down")),
  enabled: true,
};

const account = async (id: string) => {
  await getDb()
    .insert(user)
    .values({ email: `${id}@example.com`, id, name: id, username: id });

  return id;
};

const component = async (userId: string, slug: string, visibility: "private" | "public") => {
  const row = await upsertComponent({
    bundle: "b".repeat(16),
    description: "",
    name: `Dial ${slug}`,
    slug,
    tags: ["motion"],
    userId,
  });

  await setVisibility(row.id, visibility);
  await indexReference(row.id, embedding().indexing);

  return row.id;
};

const save = async (
  userId: string,
  name: string,
  values: Partial<typeof reference.$inferInsert> = {},
) => {
  const id = newReferenceId();
  await insertReference({ description: "", files: [], id, links: [], name, userId, ...values });

  return id;
};

const search = async (word: string, scope?: SearchScope) => {
  const found = await catalogSearch().find({
    inferred: new Set(),
    keywords: [{ synonyms: [], term: word }],
    limit: 20,
    offset: 0,
    palette: [],
    raw: word,
    scope,
  });

  return found.map((row) => row.id).toSorted();
};

const sorted = (...ids: string[]) => ids.toSorted();

resetDatabaseBeforeEach();

describe("what a search may find", () => {
  test("featured and public entries for anyone, private ones only for their owner", async () => {
    const maker = await account("maker");
    const other = await account("other");

    await catalogSearch().write([
      {
        digest: "1",
        item: {
          addedAt: "2026-01-01",
          description: "",
          id: "volume-dial",
          installable: true,
          name: "Volume dial",
          tags: [],
          words: [],
        },
      },
    ]);

    const shownComponent = await component(maker, "shown", "public");
    const hiddenComponent = await component(maker, "hidden", "private");
    const shown = await save(maker, "Dial shown", { visibility: "public" });
    const hidden = await save(maker, "Dial hidden");
    await indexReference(shown, embedding().indexing);
    await indexReference(hidden, embedding().indexing);

    const everyone = sorted("volume-dial", shownComponent, shown);
    assert.deepEqual(await search("dial"), ["volume-dial"]);
    assert.deepEqual(await search("dial", { viewerId: null }), everyone);
    assert.deepEqual(await search("dial", { viewerId: other }), everyone);
    assert.deepEqual(
      await search("dial", { viewerId: maker }),
      sorted("volume-dial", shownComponent, hiddenComponent, shown, hidden),
    );
    assert.deepEqual(
      await search("dial", { mineOnly: true, viewerId: maker }),
      sorted(shownComponent, hiddenComponent, shown, hidden),
    );
    assert.deepEqual(await search("dial", { mineOnly: true, viewerId: null }), []);
    assert.deepEqual(
      await search("dial", { kind: "capture", viewerId: maker }),
      sorted(shown, hidden),
    );
    assert.deepEqual(
      await search("dial", { kind: "component", viewerId: null }),
      sorted("volume-dial", shownComponent),
    );
  });

  test("an entry made private, taken down or deleted leaves everyone's search at once", async () => {
    const maker = await account("maker");
    const id = await component(maker, "shown", "public");
    const saved = await save(maker, "Dial", { visibility: "public" });
    await indexReference(saved, embedding().indexing);

    await setVisibility(id, "private");
    assert.deepEqual(await search("dial", { viewerId: null }), [saved]);

    await deleteOwnComponent(maker, "shown");
    await getDb().delete(reference).where(eq(reference.id, saved));
    assert.deepEqual(await search("dial", { viewerId: maker }), []);
  });
});

describe("indexing what accounts keep", () => {
  test("a reference is found by its note, tags, author, source and what the model saw", async () => {
    const maker = await account("maker");
    const { indexing, texts } = embedding();

    const id = await save(maker, "Volume", {
      author: { name: "Ana", url: "" },
      description: "Clicks at each stop",
      pageUrl: "https://www.example.com/a",
      tags: ["audio"],
      visualDescription: "A brushed metal wheel",
    });

    await indexReference(id, indexing);

    const scope = { viewerId: maker };

    await Promise.all(
      ["volume", "clicks", "audio", "ana", "example", "brushed"].map(async (word) => {
        assert.deepEqual(await search(word, scope), [id], word);
      }),
    );

    assert.deepEqual(texts, ["Volume Clicks at each stop audio A brushed metal wheel"]);
  });

  test("a tag filter finds a capture by what its owner's tags mean and by what the model saw", async () => {
    const maker = await account("maker");
    const typed = await save(maker, "Volume", { tags: ["knob", "client-x"] });
    const seen = await save(maker, "Loudness", { tags: ["client-y"], visualTags: ["sliders"] });
    await indexReference(typed, embedding().indexing);
    await indexReference(seen, embedding().indexing);

    const tagged = async (...tags: string[]) => {
      const found = await catalogSearch().find({
        inferred: new Set(),
        keywords: [],
        limit: 20,
        offset: 0,
        palette: [],
        raw: "",
        scope: { viewerId: maker },
        tags,
      });

      return found.map((row) => row.id).toSorted();
    };

    assert.deepEqual(await tagged("sliders"), sorted(typed, seen));
    assert.deepEqual(await tagged("sliders", "client-y"), [seen]);
    assert.deepEqual(await tagged("knob"), [typed]);
  });

  test("an edited reference replaces its words and tags", async () => {
    const maker = await account("maker");
    const id = await save(maker, "Dial", { tags: ["audio"] });
    await indexReference(id, embedding().indexing);
    await getDb()
      .update(reference)
      .set({ name: "Wheel", tags: ["motion"] })
      .where(eq(reference.id, id));
    await indexReference(id, embedding().indexing);

    assert.deepEqual(await search("dial", { viewerId: maker }), []);
    assert.deepEqual(await search("audio", { viewerId: maker }), []);
    assert.deepEqual(await search("wheel", { viewerId: maker }), [id]);
  });

  test("a failed embedding still leaves the words searchable, and the sync finishes it", async () => {
    const maker = await account("maker");
    const id = await save(maker, "Dial");
    await indexReference(id, down);
    assert.deepEqual(await search("dial", { viewerId: maker }), [id]);

    const { indexing, texts } = embedding();
    assert.deepEqual(await syncEntries(indexing), { failed: [], total: 1, updated: 1 });
    assert.deepEqual(texts, ["Dial"]);
    assert.deepEqual(await syncEntries(indexing), { failed: [], total: 1, updated: 0 });
  });

  test("the sync indexes every published component and settled reference that is missing", async () => {
    const maker = await account("maker");
    const id = await save(maker, "Dial");
    await save(maker, "Dial arriving", { status: "enriching" });

    const row = await upsertComponent({
      bundle: "b".repeat(16),
      description: "",
      name: "Dial",
      slug: "dial",
      tags: [],
      userId: maker,
    });

    await syncEntries(embedding(3).indexing);

    const found = await catalogSearch().find({
      embedding: axis(3),
      embeddingModel,
      inferred: new Set(),
      keywords: [],
      limit: 20,
      offset: 0,
      palette: [],
      raw: "turn it up",
      scope: { viewerId: maker },
    });

    assert.deepEqual(found.map((entry) => entry.id).toSorted(), sorted(id, row.id));
  });
});
