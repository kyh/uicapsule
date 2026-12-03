import assert from "node:assert/strict";
import { test } from "node:test";

import { parseEnv } from "../env.ts";
import { baseUrlOf, canonicalOriginOf } from "./base-url.ts";

test("preview deploys accept both the deployment URL and the branch alias", () => {
  const source = parseEnv({
    VERCEL_BRANCH_URL: "uicapsule-git-feature-kyh.vercel.app",
    VERCEL_ENV: "preview",
    VERCEL_URL: "uicapsule-abc123-kyh.vercel.app",
  });

  assert.deepEqual(baseUrlOf(source), {
    allowedHosts: ["uicapsule-abc123-kyh.vercel.app", "uicapsule-git-feature-kyh.vercel.app"],
    fallback: "https://uicapsule-abc123-kyh.vercel.app",
    protocol: "https",
  });
});

test("production falls back to the production host for unlisted aliases", () => {
  const source = parseEnv({
    VERCEL_ENV: "production",
    VERCEL_PROJECT_PRODUCTION_URL: "uicapsule.com",
  });

  assert.deepEqual(baseUrlOf(source), {
    allowedHosts: ["uicapsule.com"],
    fallback: "https://uicapsule.com",
    protocol: "https",
  });
});

test("off Vercel the origin is BETTER_AUTH_URL, else localhost", () => {
  assert.equal(
    baseUrlOf(parseEnv({ BETTER_AUTH_URL: "http://localhost:3300" })),
    "http://localhost:3300",
  );
  assert.equal(baseUrlOf(parseEnv({ BETTER_AUTH_URL: "" })), "http://localhost:3000");
});

test("a pulled production env with no hosts, as the :remote scripts run, falls back off Vercel", () => {
  const pulled = parseEnv({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "" });

  assert.equal(baseUrlOf(pulled), "http://localhost:3000");
  assert.equal(canonicalOriginOf(pulled), "http://localhost:3000");
});

test("the canonical origin is the production host, or a preview's branch URL", () => {
  assert.equal(
    canonicalOriginOf(
      parseEnv({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "uicapsule.com" }),
    ),
    "https://uicapsule.com",
  );
  assert.equal(
    canonicalOriginOf(
      parseEnv({
        VERCEL_BRANCH_URL: "uicapsule-git-feature-kyh.vercel.app",
        VERCEL_ENV: "preview",
        VERCEL_URL: "uicapsule-abc123-kyh.vercel.app",
      }),
    ),
    "https://uicapsule-git-feature-kyh.vercel.app",
  );
});
