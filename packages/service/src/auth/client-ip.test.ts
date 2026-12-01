import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getIP } from "better-auth/api";

import { parseEnv } from "../env.ts";
import { clientIpOptionsOf } from "./client-ip.ts";

const clientIpOf = (source: NodeJS.ProcessEnv, headers: Record<string, string>) =>
  getIP(new Headers(headers), { advanced: { ipAddress: clientIpOptionsOf(parseEnv(source)) } });

describe("clientIpOptionsOf", () => {
  test("pins Vercel's own header on Vercel", () => {
    assert.deepEqual(clientIpOptionsOf(parseEnv({ VERCEL: "1" })), {
      ipAddressHeaders: ["x-vercel-forwarded-for"],
    });
  });

  test("keeps better-auth's default elsewhere", () => {
    assert.deepEqual(clientIpOptionsOf(parseEnv({})), {});
    assert.deepEqual(clientIpOptionsOf(parseEnv({ VERCEL: "" })), {});
  });

  test("on Vercel the rate limiter reads the address Vercel set, not one a proxy forwarded", () => {
    const headers = { "x-forwarded-for": "203.0.113.9", "x-vercel-forwarded-for": "198.51.100.7" };
    assert.equal(clientIpOf({ VERCEL: "1" }, headers), "198.51.100.7");
    assert.equal(clientIpOf({}, headers), "203.0.113.9");
  });
});
