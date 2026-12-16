import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { blobAccess, sandboxNetworkPolicy } from "./blob-access.ts";

const TOKEN = "vercel_blob_rw_Store1_s3cret";

describe("blobAccess", () => {
  test("hands the sandbox a placeholder for the same store and adds the token at the firewall", () => {
    const access = blobAccess(TOKEN);

    assert.deepEqual(access?.env, {
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_Store1_placeholder",
      VERCEL_BLOB_API_URL: "https://blob.vercel-storage.com",
    });
    assert.equal(JSON.stringify(access?.env).includes("s3cret"), false);
    assert.deepEqual(access?.allow, {
      "blob.vercel-storage.com": [
        { transform: [{ headers: { authorization: `Bearer ${TOKEN}` } }] },
      ],
    });
  });

  test("gives nothing for a missing or malformed token", () => {
    assert.equal(blobAccess(""), null);
    assert.equal(blobAccess("not-a-token"), null);
  });
});

describe("sandboxNetworkPolicy", () => {
  test("lets every host through, and adds no credential to a session without Blob access", () => {
    assert.deepEqual(sandboxNetworkPolicy(null), { allow: { "*": [] } });
  });

  test("adds the Blob credential beside the open egress", () => {
    const policy = sandboxNetworkPolicy(blobAccess(TOKEN));

    assert.deepEqual(policy.allow["*"], []);
    assert.equal(policy.allow["blob.vercel-storage.com"]?.length, 1);
  });
});
