import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { redirectHostOf } from "./redirect-host.ts";

describe("redirectHostOf", () => {
  test("names the host and port the code goes to", () => {
    assert.equal(redirectHostOf("https://claude.ai/api/mcp/auth_callback"), "claude.ai");
    assert.equal(redirectHostOf("http://127.0.0.1:33418/callback"), "127.0.0.1:33418");
  });

  test("names nothing for a missing or unreadable redirect", () => {
    assert.equal(redirectHostOf(null), null);
    assert.equal(redirectHostOf("not a url"), null);
  });
});
