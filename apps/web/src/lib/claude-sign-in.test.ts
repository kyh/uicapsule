import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { claudeFailureOf, signInEntryOf } from "./claude-sign-in.ts";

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

describe("claudeFailureOf", () => {
  test("says nothing until a Claude sign-in comes back with an error", () => {
    assert.equal(claudeFailureOf("?idp_hint=claude"), null);
  });

  test("never claims the person declined, since access_denied also means they couldn't approve", () => {
    assert.match(claudeFailureOf("?error=access_denied") ?? "", /didn't sign you in/u);
    assert.match(claudeFailureOf("?error=issuer_mismatch") ?? "", /didn't finish/u);
  });
});
