import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { user } from "@repo/db/drizzle-schema-auth";
import { anonymousWrite, reference } from "@repo/db/drizzle-schema-reference";
import { getDb } from "@repo/db/drizzle-client";
import {
  ANONYMOUS_REFERENCES_PER_HOUR,
  REFERENCE_MAX_COUNT,
  createReferenceSchema,
  newReferenceId,
} from "@repo/contract/reference/reference-schema";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { createReference, prepareReference } from "./reference-service.ts";

const headers = new Headers({ "x-real-ip": "203.0.113.9" });
const visitor = { headers, kind: "visitor" } as const;

const linkOnly = () =>
  createReferenceSchema.parse({
    description: "",
    files: [],
    id: newReferenceId(),
    links: ["https://example.invalid/dial"],
    name: "Dial",
  });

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

  test("a full account's link-only save is refused, not kept past the cap", async () => {
    const owner = { id: "user-full" };
    await getDb().insert(user).values({ email: "full@example.com", id: owner.id, name: "Full" });

    await getDb()
      .insert(reference)
      .values(
        Array.from({ length: REFERENCE_MAX_COUNT }, (_, index) => ({
          description: "",
          files: [],
          id: newReferenceId(),
          links: [`https://example.invalid/${index}`],
          name: `Kept ${index}`,
          userId: owner.id,
        })),
      );

    await assert.rejects(createReference(owner, linkOnly()), { code: "FORBIDDEN" });
  });
});
