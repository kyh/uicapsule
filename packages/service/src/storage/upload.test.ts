import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { eq } from "drizzle-orm";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { acceptUpload, signedUploadUrl } from "./upload.ts";

const memoryBlob = (duringStore?: () => Promise<void>) => {
  const files = new Set<string>();
  let stored = 0;

  return {
    files,
    remove: async (pathname: string) => {
      files.delete(pathname);
      await Promise.resolve();
    },
    store: async ({ pathname }: { pathname: string }) => {
      if (files.has(pathname)) {
        throw new Error("This blob already exists");
      }

      stored += 1;
      files.add(pathname);
      await duringStore?.();
    },
    stored: () => stored,
  };
};

const uploadFor = async (
  owner: string | null,
  blob: Pick<ReturnType<typeof memoryBlob>, "remove" | "store">,
) => {
  const url = await signedUploadUrl({
    contentType: "text/css",
    owner,
    pathname: `components/${owner}/dial/index.css`,
    size: 9,
  });

  return await acceptUpload(new Request(url, { body: "a{}", method: "PUT" }), blob);
};

const timedOut = async () => await Promise.reject(new Error("Blob timed out"));

describe("acceptUpload", () => {
  resetDatabaseBeforeEach();

  test("a file for an account that still exists, or for a visitor, is kept", async () => {
    await getDb().insert(user).values({ email: "u1@example.com", id: "u1", name: "u1" });
    const blob = memoryBlob();

    const owned = await uploadFor("u1", blob);
    const visitors = await uploadFor(null, blob);

    assert.deepEqual([owned.status, visitors.status], [204, 204]);
    assert.equal(blob.files.size, 2);
  });

  test("a URL an account asked for stores nothing once the account is deleted", async () => {
    const blob = memoryBlob();
    const response = await uploadFor("deleted", blob);

    assert.equal(response.status, 403);
    assert.equal(blob.stored(), 0);
  });

  test("a file still being stored when its account is deleted is removed", async () => {
    await getDb().insert(user).values({ email: "u1@example.com", id: "u1", name: "u1" });

    const blob = memoryBlob(async () => {
      await getDb().delete(user).where(eq(user.id, "u1"));
    });

    const response = await uploadFor("u1", blob);

    assert.equal(response.status, 403);
    assert.equal(blob.files.size, 0);
  });

  test("sending a file again finishes a removal that failed", async () => {
    await getDb().insert(user).values({ email: "u1@example.com", id: "u1", name: "u1" });

    const blob = memoryBlob(async () => {
      await getDb().delete(user).where(eq(user.id, "u1"));
    });

    await assert.rejects(uploadFor("u1", { ...blob, remove: timedOut }), /Blob timed out/u);
    assert.equal(blob.files.size, 1);

    const again = await uploadFor("u1", blob);

    assert.equal(again.status, 403);
    assert.equal(blob.files.size, 0);
  });
});
