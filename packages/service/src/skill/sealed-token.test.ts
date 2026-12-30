import assert from "node:assert/strict";
import { test } from "node:test";

import { openToken, sealToken } from "./sealed-token.ts";

const sealed = sealToken("member-token", "ada:interface-craft", "secret");

test("a sealed token opens for its owner and never shows the token", () => {
  assert.equal(openToken(sealed, "ada:interface-craft", "secret"), "member-token");
  assert.doesNotMatch(Buffer.from(sealed, "base64url").toString("latin1"), /member-token/u);
  assert.notEqual(sealToken("member-token", "ada:interface-craft", "secret"), sealed);
});

test("it opens for nobody else, under no other secret, and not once altered", () => {
  const altered = Buffer.from(sealed, "base64url");
  altered[altered.length - 1] = (altered.at(-1) ?? 0) + 1;

  assert.equal(openToken(sealed, "bob:interface-craft", "secret"), null);
  assert.equal(openToken(sealed, "ada:interface-craft", "rotated"), null);
  assert.equal(openToken(altered.toString("base64url"), "ada:interface-craft", "secret"), null);
  assert.equal(openToken("", "ada:interface-craft", "secret"), null);
});
