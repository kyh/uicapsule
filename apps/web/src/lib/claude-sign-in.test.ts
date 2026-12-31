import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { signInFailureOf, signInEntryOf } from "./claude-sign-in.ts";

describe("signInEntryOf", () => {
  test("opens on Claude when Claude's dialog sent the person and the app can sign them in", () => {
    assert.equal(signInEntryOf("?client_id=abc&idp_hint=claude&sig=x", true), "claude");
  });

  test("opens on every way in otherwise", () => {
    assert.equal(signInEntryOf("?idp_hint=claude", false), "email");
    assert.equal(signInEntryOf("?client_id=abc", true), "email");
    assert.equal(signInEntryOf("?idp_hint=google", true), "email");
  });
});

describe("signInFailureOf", () => {
  test("says nothing until a provider comes back with an error", () => {
    assert.equal(signInFailureOf("?idp_hint=claude"), null);
  });

  test("never claims the person declined, since access_denied also means they couldn't approve", () => {
    assert.match(signInFailureOf("?error=access_denied") ?? "", /didn't go through/u);
    assert.match(signInFailureOf("?error=issuer_mismatch") ?? "", /didn't finish/u);
  });
});
