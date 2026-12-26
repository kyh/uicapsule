import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { z } from "zod";

import { ENV_KEYS, PLATFORM_ENV_KEYS, parseEnv } from "./env.ts";

const READ_BY_APPS = [
  "AI_GATEWAY_API_KEY",
  "EXTENSION_ORIGINS",
  "GITHUB_APP_ID",
  "GITHUB_APP_PRIVATE_KEY",
  "GITHUB_APP_SLUG",
  "GITHUB_WEBHOOK_SECRET",
  "OPENAI_APPS_CHALLENGE",
  "SEARCH_RERANK_IMAGES",
];

const READ_BY_DB = ["TURSO_AUTH_TOKEN", "TURSO_DATABASE_URL"];

const READ_BY_CLOUD_SETUP = [
  "BLOB_STORE_ID",
  "VERCEL_GIT_REPO_SLUG",
  "VERCEL_ORG_ID",
  "VERCEL_PROJECT_ID",
];

const SET_IN_THE_SHELL = ["PORT"];

const turboSchema = z.object({
  globalEnv: z.array(z.string()),
  globalPassThroughEnv: z.array(z.string()),
});

const repoFile = (name: string) =>
  readFileSync(new URL(`../../../${name}`, import.meta.url), "utf-8");

const exampleKeys = (text: string) =>
  text.split("\n").flatMap((line) => {
    const key = /^(?:# )?(?<key>[A-Z][A-Z\d_]*)=/u.exec(line)?.groups?.key;

    return key === undefined ? [] : [key];
  });

const authUrl = (value: string) => parseEnv({ BETTER_AUTH_URL: value }).BETTER_AUTH_URL;

describe("env", () => {
  test("a blank value reads as unset, so its feature stays off", () => {
    const blank = parseEnv({
      AUTH_EMAIL_FROM: " ",
      BETTER_AUTH_SECRET: "",
      GITHUB_ISSUES_TOKEN: "",
      RESEND_API_KEY: "  ",
      VERCEL_URL: "",
    });

    assert.equal(blank.AUTH_EMAIL_FROM, undefined);
    assert.equal(blank.BETTER_AUTH_SECRET, undefined);
    assert.equal(blank.GITHUB_ISSUES_TOKEN, undefined);
    assert.equal(blank.RESEND_API_KEY, undefined);
    assert.equal(blank.VERCEL_URL, undefined);
  });

  test("a set value is kept, trimmed", () => {
    const set = parseEnv({
      AUTH_EMAIL_FROM: " UICapsule <hello@uicapsule.example> ",
      RESEND_API_KEY: "re_test",
    });

    assert.equal(set.AUTH_EMAIL_FROM, "UICapsule <hello@uicapsule.example>");
    assert.equal(set.RESEND_API_KEY, "re_test");
  });

  test("BETTER_AUTH_URL: blank is unset, a URL is its origin, anything else is refused", () => {
    assert.equal(parseEnv({}).BETTER_AUTH_URL, undefined);
    assert.equal(authUrl("  "), undefined);
    assert.equal(authUrl("http://localhost:3300/"), "http://localhost:3300");
    assert.equal(authUrl(" https://App.example.com:443/api/auth "), "https://app.example.com");
    assert.throws(() => authUrl("ftp://app.example.com"));
    assert.throws(() => authUrl("app.example.com"));
  });

  test("turbo.json's globalEnv and .env.example name every key the schema reads, and nothing else", () => {
    const { globalEnv } = turboSchema.parse(JSON.parse(repoFile("turbo.json")));

    assert.deepEqual(
      globalEnv.toSorted(),
      [...ENV_KEYS, ...READ_BY_APPS, ...READ_BY_DB, ...SET_IN_THE_SHELL].toSorted(),
    );
    assert.deepEqual(
      exampleKeys(repoFile(".env.example")).toSorted(),
      [...ENV_KEYS, ...READ_BY_APPS, ...READ_BY_CLOUD_SETUP, ...READ_BY_DB].toSorted(),
    );
  });

  test("turbo.json lets every platform key through to a task", () => {
    const turbo = turboSchema.parse(JSON.parse(repoFile("turbo.json")));
    const declared = new Set([...turbo.globalEnv, ...turbo.globalPassThroughEnv]);

    assert.deepEqual(
      PLATFORM_ENV_KEYS.filter((key) => !declared.has(key)),
      [],
    );
  });
});
