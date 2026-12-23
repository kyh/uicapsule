import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { user } from "@repo/db/drizzle-schema-auth";
import { eq } from "drizzle-orm";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { acceptUpload, signedUploadUrl } from "./upload.ts";

const memoryBlob = (duringStore?: () => Promise<void>) => {
  const files = new Set<string>();

  return {
    files,
    remove: async (pathname: string) => {
      files.delete(pathname);
      await Promise.resolve();
    },
    store: async ({ pathname }: { pathname: string }) => {
      files.add(pathname);
      await duringStore?.();
    },
  };
};

const uploadFor = async (owner: string | null, blob: ReturnType<typeof memoryBlob>) => {
  const url = await signedUploadUrl({
    contentType: "text/css",
    owner,
    pathname: `components/${owner}/dial/index.css`,
    size: 9,
  });

  return await acceptUpload(new Request(url, { body: "a{}", method: "PUT" }), blob);
};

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

  test("a URL an account asked for keeps nothing once the account is deleted", async () => {
    const blob = memoryBlob();
    const response = await uploadFor("deleted", blob);

    assert.equal(response.status, 403);
    assert.equal(blob.files.size, 0);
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
});
