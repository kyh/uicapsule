import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { styleText } from "node:util";
import { createORPCClient, ORPCError } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractClient } from "@repo/contract";
import { z } from "zod";
import { describeResponse, signIn, signInWithCode } from "./app-session.ts";
import { appUrl } from "./env.ts";
import { authorizeClient, discoverSignIn, searchedAccount, searchSignedIn } from "./mcp-sign-in.ts";

const BASE_URL = appUrl();

const EMAIL = "smoke@uicapsule.local";

const FOREIGN_ORIGIN = "https://elsewhere.example";

const deadline = () => AbortSignal.timeout(15_000);

const BOOT_BUDGET_MS = 90_000;

class SmokeError extends Error {
  override name = "SmokeError";
}

const fail: (message: string) => never = (message) => {
  throw new SmokeError(message);
};

const url = (route: string) => `${BASE_URL}${route}`;

const BROWSER_HEADERS = { origin: BASE_URL };

let cookie = "";

const link = new RPCLink({
  fetch: async (request, init) => await fetch(request, { ...init, signal: deadline() }),
  headers: () => (cookie ? { ...BROWSER_HEADERS, cookie } : BROWSER_HEADERS),
  origin: BASE_URL,
  url: "/api/orpc",
});

const client: ContractClient = createORPCClient(link);

const get = async (route: string) =>
  await fetch(url(route), { redirect: "manual", signal: deadline() });

const probeHome = async () => {
  try {
    const response = await get("/");

    return response.ok ? null : `HTTP ${response.status}`;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

const pollHome: (startedAt: number, attempts: number, lastSeen: string) => Promise<void> = async (
  startedAt,
  attempts,
  lastSeen,
) => {
  if (performance.now() - startedAt >= BOOT_BUDGET_MS) {
    fail(
      `server never answered / at ${BASE_URL} within ${BOOT_BUDGET_MS / 1000}s ` +
        `(${attempts} attempts) — last saw: ${lastSeen}`,
    );
  }

  const seen = await probeHome();

  if (seen === null) {
    return;
  }

  await sleep(250);
  await pollHome(startedAt, attempts + 1, seen);
};

const firstSlug = () => {
  const referencesDir = path.join(import.meta.dirname, "..", "references");

  const slug = fs
    .readdirSync(referencesDir)
    .toSorted()
    .find((entry) => fs.existsSync(path.join(referencesDir, entry, "meta.json")));

  return slug ?? fail(`no references/<slug>/meta.json under ${referencesDir}`);
};

const refusalOfMe = async () => {
  try {
    await client.user.me();
  } catch (error) {
    return error;
  }

  return fail("user.me answered after sign-out");
};

const registryItem = z.object({ files: z.array(z.unknown()).min(1), name: z.string() });

const step = async <T>(label: string, run: () => Promise<T>) => {
  const startedAt = performance.now();
  let result: T;

  try {
    result = await run();
  } catch (error) {
    if (error instanceof SmokeError) {
      throw error;
    }

    return fail(`${label}: ${error instanceof Error ? error.message : String(error)}`);
  }

  const elapsed = styleText("dim", `${Math.round(performance.now() - startedAt)}ms`);
  console.log(`  ${styleText("green", "✓")} ${label} ${elapsed}`);

  return result;
};

const main = async () => {
  console.log(`\n  Smoke test → ${BASE_URL}\n`);

  await step("the gallery answers /", async () => {
    await pollHome(performance.now(), 0, "no response at all");
  });

  const slug = firstSlug();

  await step(`/ui/${slug} renders`, async () => {
    const response = await get(`/ui/${slug}`);

    if (response.status !== 200) {
      fail(`/ui/${slug} answered ${await describeResponse(response)}`);
    }
  });

  await step(`/preview-frame/${slug} is a sandboxed document`, async () => {
    const response = await get(`/preview-frame/${slug}`);
    const policy = response.headers.get("content-security-policy") ?? "";

    if (response.status !== 200 || !policy.startsWith("sandbox")) {
      fail(`/preview-frame/${slug} answered ${response.status} under "${policy || "no policy"}"`);
    }
  });

  await step(`/r/${slug}.json is a registry item`, async () => {
    const response = await get(`/r/${slug}.json`);

    if (response.status !== 200) {
      fail(`/r/${slug}.json answered ${await describeResponse(response)}`);
    }

    registryItem.parse(await response.json());
  });

  await step("a code's sign-in from another site is refused", async () => {
    const response = await signInWithCode({
      baseUrl: BASE_URL,
      email: EMAIL,
      origin: FOREIGN_ORIGIN,
    });

    if (response.status !== 403) {
      fail(`a sign-in from ${FOREIGN_ORIGIN} answered ${await describeResponse(response)}`);
    }
  });

  await step(`signed in as ${EMAIL} by an emailed code`, async () => {
    cookie = await signIn({ baseUrl: BASE_URL, email: EMAIL });
  });

  await step("user.me answers the signed-in user", async () => {
    const me = await client.user.me();

    if (me.email !== EMAIL) {
      fail(`user.me answered ${me.email}, not ${EMAIL}`);
    }
  });

  await step("/mcp searches without an account", async () => {
    if (await searchSignedIn(BASE_URL, { limit: 1 })) {
      fail("an anonymous search_ui answered signedIn: true");
    }
  });

  const oauthServer = await step(
    "/mcp answers an anonymous account call with a sign-in",
    async () => await discoverSignIn(BASE_URL),
  );

  const token = await step(
    "an MCP client signs in through OAuth",
    async () => await authorizeClient(BASE_URL, cookie, oauthServer),
  );

  await step("/mcp answers the signed-in account call", async () => {
    if (!(await searchSignedIn(BASE_URL, { limit: 1, mineOnly: true }, token))) {
      fail("search_ui with a token answered signedIn: false");
    }
  });

  await step("/mcp reads the username and agent builds left that /settings shows", async () => {
    const { builds, username } = await client.user.account();

    assert.deepEqual(await searchedAccount(BASE_URL, token), { builds, username });
  });

  await step("signed out, user.me refuses", async () => {
    const response = await fetch(url("/api/auth/sign-out"), {
      body: "{}",
      headers: { ...BROWSER_HEADERS, "content-type": "application/json", cookie },
      method: "POST",
      signal: deadline(),
    });

    if (!response.ok) {
      fail(`sign-out failed: ${await describeResponse(response)}`);
    }

    const refusal = await refusalOfMe();

    if (!(refusal instanceof ORPCError) || refusal.code !== "UNAUTHORIZED") {
      fail(`user.me after sign-out threw ${String(refusal)}, not UNAUTHORIZED`);
    }
  });

  console.log(`\n  ${styleText("green", "Smoke test passed.")}\n`);
};

const run = async () => {
  try {
    await main();
  } catch (error) {
    console.error(
      `\n  ${styleText("red", "✗ Smoke test failed:")} ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
};

void run();
