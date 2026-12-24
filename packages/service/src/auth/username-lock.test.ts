import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { APIError } from "better-auth/api";
import { emailOTP, username } from "better-auth/plugins";

import { parseEnv } from "../env.ts";
import { authOptionsOf } from "./auth.ts";
import { lockUsername } from "./username-lock.ts";

const appOptions = authOptionsOf(parseEnv({}));

const signedInAuth = async () => {
  const codes: string[] = [];

  const testAuth = betterAuth({
    ...appOptions,
    database: memoryAdapter({ account: [], session: [], user: [], verification: [] }),
    logger: { disabled: true },
    plugins: [
      emailOTP({
        sendVerificationOTP: async ({ otp }) => {
          codes.push(otp);

          await Promise.resolve();
        },
      }),
      username(),
    ],
    rateLimit: { enabled: false },
    secret: "uicapsule-username-lock-integration-test-secret",
  });

  const email = "handle@example.com";

  await testAuth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });

  const signin = await testAuth.api.signInEmailOTP({
    asResponse: true,
    body: { email, otp: codes.at(-1) ?? "" },
  });

  const headers = new Headers({
    cookie: signin.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; "),
  });

  return { headers, testAuth };
};

test("a username is claimed once, then can't be renamed", async () => {
  const { headers, testAuth } = await signedInAuth();

  await testAuth.api.updateUser({ body: { username: "firsthandle" }, headers });
  const session = await testAuth.api.getSession({ headers });
  assert.equal(session?.user.username, "firsthandle");

  await assert.rejects(
    testAuth.api.updateUser({ body: { username: "secondhandle" }, headers }),
    (error) => error instanceof APIError && error.body?.code === "USERNAME_LOCKED",
  );

  await testAuth.api.updateUser({ body: { name: "Still Editable" }, headers });
  const after = await testAuth.api.getSession({ headers });
  assert.equal(after?.user.username, "firsthandle");
  assert.equal(after?.user.name, "Still Editable");
});

test("clearing a username is refused, set or not", () => {
  assert.throws(() => {
    lockUsername(null, null);
  }, APIError);
  assert.throws(() => {
    lockUsername(null, "firsthandle");
  }, APIError);
  assert.doesNotThrow(() => {
    lockUsername("firsthandle", null);
  });
});
