import assert from "node:assert/strict";
import { test } from "node:test";
import { BetterFetchError } from "@better-fetch/fetch";

import { authFailureOf } from "./auth-failure.ts";

test("a refusal gives the server's words, not the status code a thrown call carries", () => {
  const thrown = new BetterFetchError(400, "BAD_REQUEST", {
    code: "INVALID_OTP",
    message: "Invalid OTP",
  });

  assert.equal(thrown.message, "BAD_REQUEST");
  assert.deepEqual(authFailureOf(thrown), { code: "INVALID_OTP", message: "Invalid OTP" });
});

test("a refusal with no words leaves the copy to the caller", () => {
  const nothing = { code: undefined, message: undefined };

  assert.deepEqual(authFailureOf(new BetterFetchError(500, "", {})), nothing);
  assert.deepEqual(authFailureOf(new BetterFetchError(502, "", "<html>")), nothing);
  assert.deepEqual(authFailureOf(new BetterFetchError(500, "", { message: "" })), nothing);
});

test("a server that never answered is no refusal", () => {
  assert.equal(authFailureOf(new TypeError("Failed to fetch")), null);
});
