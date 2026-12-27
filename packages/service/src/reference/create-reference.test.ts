import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ORPCError } from "@orpc/server";
import { user } from "@repo/db/drizzle-schema-auth";
import { anonymousWrite, reference } from "@repo/db/drizzle-schema-reference";
import { getDb } from "@repo/db/drizzle-client";
import { eq } from "drizzle-orm";
import {
  ANONYMOUS_REFERENCES_PER_HOUR,
  REFERENCE_MAX_COUNT,
  createReferenceSchema,
  newReferenceId,
  referenceFileKey,
} from "@repo/contract/reference/reference-schema";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { createReference, prepareReference } from "./reference-service.ts";
import { fileForVisitor } from "./reference-visitor.ts";

const headers = new Headers();
const visitor = { headers, kind: "visitor" } as const;

const linkOnly = (link = "https://example.invalid/dial") =>
  createReferenceSchema.parse({
    description: "",
    files: [],
    id: newReferenceId(),
    links: [link],
    name: "Dial",
  });

const noEnrich = {
  enrich: async () => {
    await Promise.resolve();
  },
};

const fillAccount = async (id: string, role: string | null, kept: number) => {
  await getDb()
    .insert(user)
    .values({ email: `${id}@example.com`, id, name: id, role });

  await getDb()
    .insert(reference)
    .values(
      Array.from({ length: kept }, (_, index) => ({
        description: "",
        files: [],
        id: newReferenceId(),
        links: [`https://example.invalid/${index}`],
        name: `Kept ${index}`,
        userId: id,
      })),
    );

  return { id, role };
};

describe("createReference limits", () => {
  resetDatabaseBeforeEach();

  test("a visitor's link-only save skipping prepare is refused once the hour's allowance is spent", async () => {
    await Promise.all(
      Array.from({ length: ANONYMOUS_REFERENCES_PER_HOUR }, async () => {
        await spendAnonymousWrite(headers, ANONYMOUS_REFERENCES_PER_HOUR);
      }),
    );

    await assert.rejects(createReference(visitor, linkOnly()), { code: "TOO_MANY_REQUESTS" });
  });

  test("a visitor's prepare without files spends nothing, so a link-only save spends once", async () => {
    await prepareReference(null, { files: [] }, headers);

    const spent = await getDb().select().from(anonymousWrite);

    assert.equal(spent.length, 0);
  });

  test("one upload, filed again and again and all at once, files no more than the hour's allowance", async () => {
    const { id } = await prepareReference(
      null,
      { files: [{ name: "capture.png", size: 3 }] },
      headers,
    );

    let filed = 0;

    const create = async () =>
      await createReference(
        visitor,
        createReferenceSchema.parse({ ...linkOnly(), files: ["capture.png"], id }),
        {
          fileRequest: async () => {
            filed += 1;

            return await Promise.resolve({
              issueUrl: "https://example.invalid/1",
              savedTo: "github",
            });
          },
          listFiles: async () => await Promise.resolve([referenceFileKey(null, id, "capture.png")]),
        },
      );

    await create();
    await create();

    const racing = await Promise.allSettled(
      Array.from({ length: ANONYMOUS_REFERENCES_PER_HOUR }, async () => await create()),
    );

    assert.equal(filed, ANONYMOUS_REFERENCES_PER_HOUR);
    assert.equal(racing.filter((result) => result.status === "rejected").length, 2);
    await assert.rejects(create(), { code: "TOO_MANY_REQUESTS" });
  });

  test("a visitor's X link, whose media the server imports, spends one request like any other", async () => {
    const access = {
      send: async () =>
        await Promise.resolve(
          Response.json({ html_url: "https://github.com/kyh/uicapsule/issues/7", number: 7 }),
        ),
      token: "test-token",
    };

    let imports = 0;

    const load = async () => {
      imports += 1;

      return await Promise.resolve(null);
    };

    await createReference(visitor, linkOnly("https://x.com/kai/status/1866000000000000002"), {
      fileRequest: async (prefix, input) => await fileForVisitor(prefix, input, { access, load }),
    });

    const spent = await getDb().select().from(anonymousWrite);

    assert.equal(imports, 1);
    assert.deepEqual(
      spent.map((row) => row.count),
      [1],
    );
  });

  test("a visitor can prepare uploads five times an hour, apart from what it files", async () => {
    const prepare = async () =>
      await prepareReference(null, { files: [{ name: "capture.png", size: 3 }] }, headers);

    await Promise.all(
      Array.from({ length: ANONYMOUS_REFERENCES_PER_HOUR }, async () => await prepare()),
    );

    await assert.rejects(prepare(), { code: "TOO_MANY_REQUESTS" });
    await spendAnonymousWrite(headers, ANONYMOUS_REFERENCES_PER_HOUR);
  });

  test("a full account's link-only save is refused, not kept past the cap", async () => {
    const owner = await fillAccount("user-full", null, REFERENCE_MAX_COUNT);

    await assert.rejects(createReference(owner, linkOnly(), noEnrich), { code: "FORBIDDEN" });
    assert.equal(await getDb().$count(reference), REFERENCE_MAX_COUNT);
  });

  test("racing saves at the cap keep exactly the cap and refuse the rest", async () => {
    const owner = await fillAccount("user-racing", null, REFERENCE_MAX_COUNT - 2);

    const results = await Promise.allSettled(
      Array.from(
        { length: 5 },
        async (_, index) =>
          await createReference(owner, linkOnly(`https://example.invalid/race-${index}`), noEnrich),
      ),
    );

    assert.equal(results.filter((result) => result.status === "fulfilled").length, 2);

    for (const result of results) {
      if (result.status === "rejected") {
        assert.ok(result.reason instanceof ORPCError);
        assert.equal(result.reason.code, "FORBIDDEN");
      }
    }

    assert.equal(
      await getDb().$count(reference, eq(reference.userId, owner.id)),
      REFERENCE_MAX_COUNT,
    );
  });

  test("the admin's account has no cap", async () => {
    const admin = await fillAccount("user-admin", "admin", REFERENCE_MAX_COUNT);

    const saved = await createReference(admin, linkOnly(), noEnrich);

    assert.equal(saved.savedTo, "account");
    assert.equal(await getDb().$count(reference), REFERENCE_MAX_COUNT + 1);
  });

  test("a full account's link-only save of a page it keeps returns that reference", async () => {
    const owner = await fillAccount("user-kept", null, REFERENCE_MAX_COUNT - 1);
    const first = await createReference(owner, linkOnly(), noEnrich);

    const again = await createReference(
      owner,
      linkOnly("https://www.example.invalid/dial/"),
      noEnrich,
    );

    assert.ok(first.savedTo === "account" && again.savedTo === "account");
    assert.equal(again.reference.id, first.reference.id);
  });

  test("a link-only save of a page the account keeps adds the tags it lacked, as saveLink does", async () => {
    const owner = await fillAccount("user-tagged", null, 1);
    const first = await createReference(owner, { ...linkOnly(), tags: ["dial"] }, noEnrich);
    const again = await createReference(owner, { ...linkOnly(), tags: ["dial", "knob"] }, noEnrich);

    assert.ok(first.savedTo === "account" && again.savedTo === "account");
    assert.equal(again.reference.id, first.reference.id);
    assert.deepEqual(again.reference.tags, ["knob", "dial"]);
  });
});
