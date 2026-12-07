import assert from "node:assert/strict";
import { test } from "node:test";

import { newReferenceId, referenceKey } from "@repo/contract/reference/reference-schema";

import type { LegacyStore } from "./legacy-files.ts";
import { moveLegacyFiles } from "./legacy-files.ts";
import type { ReferenceRecord } from "./reference-store.ts";
import { referenceView } from "./reference-view.ts";

const memoryStore = (seed: string[]) => {
  const files = new Map(seed.map((pathname) => [pathname, "seeded"]));

  const store: LegacyStore = {
    copy: async (from, to, contentType) => {
      await Promise.resolve();
      assert.ok(files.has(from), `copy from a missing ${from}`);
      files.set(to, contentType ?? "unknown");
    },
    del: async (pathnames) => {
      await Promise.resolve();

      for (const pathname of pathnames) {
        files.delete(pathname);
      }
    },
    list: async (prefix) => {
      await Promise.resolve();

      return [...files.keys()].filter((key) => key.startsWith(`${prefix}/`));
    },
  };

  return { files, store };
};

const savedBeforeRename = () => {
  const id = newReferenceId();

  const record: ReferenceRecord = {
    build: null,
    component: null,
    reference: {
      author: null,
      createdAt: new Date(),
      description: "",
      files: ["shot.png", "clip.mp4"],
      html: null,
      id,
      links: [],
      name: "Dial",
      pageUrl: null,
      selector: null,
      spec: null,
      tags: [],
      userId: "u1",
    },
  };

  return { id, legacy: [`ideas/u1/${id}/shot.png`, `ideas/u1/${id}/clip.mp4`], record };
};

test("a capture saved under ideas/ loads and deletes after the move", async () => {
  const { id, legacy, record } = savedBeforeRename();
  const { files, store } = memoryStore([...legacy, "components/u1/b1/index.js"]);

  const moves = await moveLegacyFiles(store, { dryRun: false, keep: false });

  assert.equal(moves.length, 2);
  assert.deepEqual([...files.keys()].toSorted(), [
    "components/u1/b1/index.js",
    `references/u1/${id}/clip.mp4`,
    `references/u1/${id}/shot.png`,
  ]);
  assert.equal(files.get(`references/u1/${id}/shot.png`), "image/png");

  for (const file of referenceView(record).files) {
    assert.ok(files.has(new URL(file.url).pathname.slice(1)), `${file.url} resolves`);
  }

  await store.del(await store.list(referenceKey("u1", id)));
  assert.deepEqual([...files.keys()], ["components/u1/b1/index.js"]);
});

test("a second run changes nothing", async () => {
  const { legacy } = savedBeforeRename();
  const { files, store } = memoryStore(legacy);

  await moveLegacyFiles(store, { dryRun: false, keep: false });
  const after = [...files.keys()];

  assert.deepEqual(await moveLegacyFiles(store, { dryRun: false, keep: false }), []);
  assert.deepEqual([...files.keys()], after);
});

test("a dry run only reports, and keep leaves the originals", async () => {
  const { id, legacy } = savedBeforeRename();
  const { files, store } = memoryStore(legacy);

  const planned = await moveLegacyFiles(store, { dryRun: true, keep: false });

  assert.deepEqual(planned[0], { from: legacy[0], to: `references/u1/${id}/shot.png` });
  assert.deepEqual([...files.keys()], legacy);

  await moveLegacyFiles(store, { dryRun: false, keep: true });
  assert.equal(files.size, 4);
});
