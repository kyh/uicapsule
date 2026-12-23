import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getDb } from "@repo/db/drizzle-client";
import { rateLimit, session, user, verification } from "@repo/db/drizzle-schema-auth";
import { eq } from "drizzle-orm";

import { claimUsername } from "../component/component-store.ts";
import { parseEnv } from "../env.ts";
import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createAuth } from "./auth.ts";

const ORIGIN = "http://localhost:3000";

const testAuth = () =>
  createAuth(
    parseEnv({
      BETTER_AUTH_SECRET: "uicapsule-auth-database-test-secret-000000",
      BETTER_AUTH_URL: ORIGIN,
    }),
    getDb(),
  );

const mintCode = async (auth: ReturnType<typeof testAuth>, email: string) =>
  await auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });

const signInRequest = (email: string, otp: string) =>
  new Request(`${ORIGIN}/api/auth/sign-in/email-otp`, {
    body: JSON.stringify({ email, otp }),
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
      "x-forwarded-for": "203.0.113.9",
    },
    method: "POST",
  });

describe("better-auth on the Drizzle adapter", () => {
  resetDatabaseBeforeEach();

  test("a code signs a new address up: its user and session rows are stored, and sign-out removes the session", async () => {
    const auth = testAuth();
    const email = "stored@example.com";

    const response = await auth.handler(signInRequest(email, await mintCode(auth, email)));
    assert.equal(response.status, 200);

    const [stored] = await getDb().select().from(user).where(eq(user.email, email));
    assert.ok(stored);
    assert.equal(stored.emailVerified, true);
    assert.ok(stored.createdAt instanceof Date);

    const sessions = await getDb().select().from(session).where(eq(session.userId, stored.id));
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0]?.ipAddress, "203.0.113.9");

    const headers = new Headers({
      cookie: response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; "),
    });

    const current = await auth.api.getSession({ headers });
    assert.equal(current?.user.id, stored.id);

    await auth.api.signOut({ headers });
    assert.deepEqual(await getDb().select().from(session), []);
  });

  test("signing in again reuses the stored user", async () => {
    const auth = testAuth();
    const email = "again@example.com";

    const first = await auth.api.signInEmailOTP({
      body: { email, otp: await mintCode(auth, email) },
    });

    const second = await auth.api.signInEmailOTP({
      body: { email, otp: await mintCode(auth, email) },
    });

    assert.equal(second.user.id, first.user.id);

    const users = await getDb().select().from(user);
    assert.equal(users.length, 1);
  });

  test("the rate limiter keeps its counts in the rate_limit table and refuses once over", async () => {
    const auth = testAuth();

    const attemptUntilRefused: (attempts: number[]) => Promise<number[]> = async (attempts) => {
      if (attempts.includes(429) || attempts.length >= 20) {
        return attempts;
      }

      const response = await auth.handler(signInRequest("limited@example.com", "000000"));

      return await attemptUntilRefused([...attempts, response.status]);
    };

    const statuses = await attemptUntilRefused([]);
    assert.equal(statuses.at(-1), 429);

    const rows = await getDb().select().from(rateLimit);
    assert.ok(rows.some((row) => row.key.includes("203.0.113.9")));
  });

  test("a sign-in code is stored only as its hash, and a minted one still signs in", async () => {
    const auth = testAuth();
    const email = "hashed@example.com";
    const code = await mintCode(auth, email);

    const rows = await getDb().select().from(verification);
    assert.equal(rows.length, 1);
    assert.ok(rows.every(({ value }) => !value.includes(code)));

    const response = await auth.handler(signInRequest(email, code));
    assert.equal(response.status, 200);
  });

  test("a username an MCP claim was told it holds is never renamed by a claim from settings under way", async () => {
    const auth = testAuth();
    const email = "claims@example.com";
    const response = await auth.handler(signInRequest(email, await mintCode(auth, email)));

    const headers = new Headers({
      cookie: response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; "),
    });

    const [account] = await getDb().select().from(user).where(eq(user.email, email));
    assert.ok(account);

    const { adapter, internalAdapter } = await auth.$context;
    const read = internalAdapter.findUserById.bind(internalAdapter);
    const write = adapter.updateMany.bind(adapter);
    let told: string | undefined;

    adapter.updateMany = async (changes) => {
      told ??= await claimUsername(account.id, "from-mcp");

      return await write(changes);
    };

    internalAdapter.findUserById = async (id) => {
      const found = await read(id);
      told ??= await claimUsername(id, "from-mcp");

      return found;
    };

    const settings = await Promise.allSettled([
      auth.api.updateUser({ body: { username: "from-settings" }, headers }),
    ]);

    const [stored] = await getDb().select().from(user).where(eq(user.id, account.id));
    assert.notEqual(told, undefined);
    assert.equal(stored?.username, told);
    assert.equal(settings[0].status === "fulfilled", told === "from-settings");
  });

  test("a claim from settings is one write: the database failing after it can't keep the name of a refused request", async () => {
    const auth = testAuth();
    const email = "one-write@example.com";
    const response = await auth.handler(signInRequest(email, await mintCode(auth, email)));

    const headers = new Headers({
      cookie: response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; "),
    });

    const { adapter } = await auth.$context;
    adapter.update = async () => await Promise.reject(new Error("The database went away"));

    const [settled] = await Promise.allSettled([
      auth.api.updateUser({ body: { name: "Maker", username: "one-write" }, headers }),
    ]);

    const [stored] = await getDb().select().from(user).where(eq(user.email, email));

    assert.deepEqual(
      [stored?.username, stored?.name],
      settled.status === "fulfilled" ? ["one-write", "Maker"] : [null, "one-write"],
    );
  });

  test("public client registration allows 3 a minute per address", async () => {
    const auth = testAuth();

    const register = async () =>
      await auth.handler(
        new Request(`${ORIGIN}/api/auth/oauth2/register`, {
          body: JSON.stringify({
            client_name: "Limited",
            redirect_uris: ["http://127.0.0.1:33418/callback"],
            token_endpoint_auth_method: "none",
          }),
          headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.20" },
          method: "POST",
        }),
      );

    const first = await register();
    const second = await register();
    const third = await register();
    const fourth = await register();

    assert.deepEqual(
      [first, second, third, fourth].map((response) => response.status === 429),
      [false, false, false, true],
    );
  });
});
