import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";

import { parseEnv } from "../env.ts";
import { authOptionsOf } from "./auth.ts";

test("session cookie is SameSite Lax or Strict, never None", async () => {
  const { authCookies } = await betterAuth(authOptionsOf(parseEnv({}))).$context;
  const sameSite = String(authCookies.sessionToken.attributes.sameSite).toLowerCase();

  assert.ok(
    sameSite === "lax" || sameSite === "strict",
    `session cookie sameSite must be lax or strict, got ${sameSite}`,
  );
});
