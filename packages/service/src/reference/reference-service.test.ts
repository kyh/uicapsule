import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { reference } from "@repo/db/drizzle-schema-reference";
import { getDb } from "@repo/db/drizzle-client";
import {
  AGENT_BUILDS_PER_MONTH,
  REFERENCE_MAX_COUNT,
  createReferenceSchema,
  newReferenceId,
  referenceKey,
} from "@repo/contract/reference/reference-schema";
import type { BuildTarget } from "@repo/contract/reference/reference-contract";

import { insertRun } from "../agent-build/run-store.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import {
  buildReference,
  createReference,
  getReference,
  prepareReference,
  removeReference,
  updateReference,
} from "./reference-service.ts";
import { othersReferences, publicReference, publicReferences } from "./reference-showcase.ts";
import { findOwnReference, insertReference } from "./reference-store.ts";

const account = async (
  id: string,
  { role = null, username = null }: { role?: string | null; username?: string | null } = {},
) => {
  await getDb()
    .insert(user)
    .values({ email: `${id}@example.com`, id, name: id, role, username });

  return { id, role, username };
};

const keep = async (userId: string, name = "Dial") => {
  const id = newReferenceId();
  await insertReference({ description: "", files: [], id, links: [], name, userId });

  return id;
};

const nothingDeleted = async () => await Promise.resolve([]);

const startsRecorded = () => {
  const starts: { admit: boolean; referenceId: string; target: BuildTarget }[] = [];

  const start = async (
    _userId: string,
    referenceId: string,
    target: BuildTarget,
    admit?: (build: { createdAt: Date; id: string }) => Promise<string | null>,
  ) => {
    starts.push({ admit: admit !== undefined, referenceId, target });

    return await Promise.resolve("build");
  };

  return { start, starts };
};

resetDatabaseBeforeEach();

describe("reference service", () => {
  test("prepare hands an account an id and one upload URL per file, until it is full", async () => {
    const owner = await account("user-prepare");

    const prepared = await prepareReference(
      owner,
      { files: [{ name: "shot.png", size: 10 }] },
      new Headers(),
    );

    assert.deepEqual(
      prepared.uploads.map((upload) => [upload.name, upload.contentType]),
      [["shot.png", "image/png"]],
    );
    assert.match(prepared.uploads[0]?.url ?? "", /\/api\/upload\?token=/u);

    await getDb()
      .insert(reference)
      .values(
        Array.from({ length: REFERENCE_MAX_COUNT }, (_, index) => ({
          description: "",
          files: [],
          id: newReferenceId(),
          links: [],
          name: `Kept ${index}`,
          userId: owner.id,
        })),
      );

    await assert.rejects(prepareReference(owner, { files: [] }, new Headers()), {
      code: "FORBIDDEN",
    });
  });

  test("an account's link-only save is kept at once and hands the save to be filled in", async () => {
    const owner = await account("user-create");
    const enriched: string[] = [];

    const saved = await createReference(
      owner,
      createReferenceSchema.parse({
        description: "",
        files: [],
        id: newReferenceId(),
        links: ["https://example.invalid/dock"],
        name: "Dock",
      }),
      {
        enrich: async ({ userId }) => {
          enriched.push(userId);
          await Promise.resolve();
        },
      },
    );

    assert.ok(saved.savedTo === "account");
    assert.equal(saved.reference.status, "saved");
    assert.deepEqual(enriched, [owner.id]);
    const stored = await getReference(owner, saved.reference.id);
    assert.equal(stored.name, "Dock");
  });

  test("a save whose workflow run can't start is kept, and failed at once", async () => {
    const owner = await account("user-unstarted");

    const saved = await createReference(
      owner,
      createReferenceSchema.parse({
        description: "",
        files: [],
        id: newReferenceId(),
        links: ["https://example.invalid/dock"],
        name: "Dock",
      }),
      {
        enrich: async () => {
          await Promise.reject(new Error("The queue is down"));
        },
      },
    );

    assert.ok(saved.savedTo === "account");
    assert.equal(saved.reference.status, "failed");
  });

  test("an update writes only the fields given, and only on the owner's reference", async () => {
    const owner = await account("user-update");
    const other = await account("user-other");
    const id = await keep(owner.id);

    const updated = await updateReference(owner, { id, name: "Knob", tags: ["motion"] });
    assert.equal(updated.name, "Knob");
    assert.deepEqual(updated.tags, ["motion"]);
    const unchanged = await updateReference(owner, { id });
    assert.equal(unchanged.name, "Knob");

    await assert.rejects(updateReference(other, { id, name: "Taken" }), { code: "NOT_FOUND" });
    const stored = await getReference(owner, id);
    assert.equal(stored.name, "Knob");
  });

  test("a reference goes public only under a username, without its captured markup", async () => {
    const nameless = await account("user-nameless");
    const hidden = await keep(nameless.id);
    await assert.rejects(updateReference(nameless, { id: hidden, visibility: "public" }), {
      code: "PRECONDITION_FAILED",
    });

    const owner = await account("user-public", { username: "maker" });
    const id = newReferenceId();
    await insertReference({
      description: "Clicks at each stop",
      files: [],
      html: "<div>secret</div>",
      id,
      links: [],
      name: "Dial",
      pageUrl: "https://example.com/dial",
      selector: "#secret",
      userId: owner.id,
    });
    assert.equal(await publicReference(id), null);
    assert.deepEqual(await publicReferences("maker"), []);

    const shown = await updateReference(owner, { id, visibility: "public" });
    assert.equal(shown.visibility, "public");

    const seen = await publicReference(id);
    assert.equal(seen?.handle, "maker");
    assert.deepEqual(seen?.source, { url: "https://example.com/dial" });
    assert.doesNotMatch(JSON.stringify(seen), /secret/u);

    const [listed, others] = await Promise.all([publicReferences("maker"), othersReferences(null)]);

    assert.deepEqual(
      listed.map((found) => found.id),
      [id],
    );
    assert.equal(others.length, 1);
    assert.deepEqual(await othersReferences(owner.id), []);

    await updateReference(owner, { id, visibility: "private" });
    assert.equal(await publicReference(id), null);
  });

  test("remove deletes the owner's files, then its row, and refuses anyone else's", async () => {
    const owner = await account("user-remove");
    const other = await account("user-other");
    const id = await keep(owner.id);
    const prefix = referenceKey(owner.id, id);
    const deleted: { kept: boolean; prefix: string }[] = [];

    const deleteFiles = async (key: string) => {
      deleted.push({ kept: (await findOwnReference(owner.id, id)) !== undefined, prefix: key });

      return [];
    };

    await assert.rejects(removeReference(other, id, { deleteFiles }), { code: "NOT_FOUND" });
    assert.deepEqual(deleted, []);

    assert.deepEqual(await removeReference(owner, id, { deleteFiles }), { id });
    assert.deepEqual(deleted, [
      { kept: true, prefix },
      { kept: false, prefix },
    ]);
    await assert.rejects(getReference(owner, id), { code: "NOT_FOUND" });
  });

  test("a remove whose files can't be deleted keeps the reference, and removing it again finishes", async () => {
    const owner = await account("user-remove");
    const id = await keep(owner.id);
    const storageDown = new Error("Blob is down");

    await assert.rejects(
      removeReference(owner, id, {
        deleteFiles: async () => await Promise.reject(storageDown),
      }),
      storageDown,
    );

    const kept = await getReference(owner, id);
    assert.equal(kept.id, id);

    assert.deepEqual(await removeReference(owner, id, { deleteFiles: nothingDeleted }), { id });
    await assert.rejects(getReference(owner, id), { code: "NOT_FOUND" });
  });

  test("a remove whose last sweep fails still removes the reference", async () => {
    const owner = await account("user-remove");
    const id = await keep(owner.id);
    let sweeps = 0;

    const deleteFiles = async () => {
      sweeps += 1;

      return sweeps === 1
        ? await Promise.resolve([])
        : await Promise.reject(new Error("Blob is down"));
    };

    assert.deepEqual(await removeReference(owner, id, { deleteFiles }), { id });
    assert.equal(sweeps, 2);
    await assert.rejects(getReference(owner, id), { code: "NOT_FOUND" });
  });
});

describe("buildReference", () => {
  test("an admin's reference builds into the repository, with no username and no quota", async () => {
    const admin = await account("user-admin", { role: "admin" });
    const id = await keep(admin.id);
    const { start, starts } = startsRecorded();

    const read = await buildReference(admin, id, { start });

    assert.equal(read.id, id);
    assert.deepEqual(starts, [{ admit: false, referenceId: id, target: "repository" }]);
  });

  test("a user's reference builds into their account, admitted against the month's quota", async () => {
    const owner = await account("user-build", { username: "maker" });
    const id = await keep(owner.id);
    const { start, starts } = startsRecorded();

    const read = await buildReference(owner, id, { start });

    assert.equal(read.id, id);
    assert.deepEqual(starts, [{ admit: true, referenceId: id, target: "account" }]);
  });

  test("a user without a username, a reference that isn't theirs, or a spent quota starts nothing", async () => {
    const nameless = await account("user-nameless");
    const owner = await account("user-build", { username: "maker" });
    const id = await keep(owner.id);
    const { start, starts } = startsRecorded();

    await assert.rejects(buildReference(nameless, await keep(nameless.id), { start }), {
      code: "PRECONDITION_FAILED",
    });
    await assert.rejects(buildReference(owner, "missing", { start }), { code: "NOT_FOUND" });

    await Promise.all(
      Array.from({ length: AGENT_BUILDS_PER_MONTH }, async () => {
        await insertRun({ captureId: id, target: "account", userId: owner.id });
      }),
    );

    await assert.rejects(buildReference(owner, id, { start }), { code: "FORBIDDEN" });
    assert.deepEqual(starts, []);
  });
});
