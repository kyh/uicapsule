import assert from "node:assert/strict";
import { test } from "node:test";
import { RPCHandler } from "@orpc/server/fetch";
import { z } from "zod";

import { getAuth } from "./auth/auth.ts";
import { createORPCContext } from "./orpc.ts";
import { appRouter } from "./root-router.ts";
import { resetDatabaseBeforeEach } from "./test-support/db-suite.test-utils.ts";

const handler = new RPCHandler(appRouter);

const errorSchema = z.object({ json: z.object({ code: z.string() }) });

const call = async (path: string, body: string, headers = new Headers()) => {
  const { response } = await handler.handle(
    new Request(`http://localhost:3000/api/orpc/${path}`, {
      body,
      headers: { "content-type": "application/json" },
      method: "POST",
    }),
    { context: createORPCContext(headers), prefix: "/api/orpc" },
  );

  assert.ok(response, `no procedure answered ${path}`);

  return { body: errorSchema.safeParse(await response.json()).data, status: response.status };
};

resetDatabaseBeforeEach();

test("an anonymous call to a protected procedure is UNAUTHORIZED before its input is validated", async () => {
  const paths = [
    "reference/get",
    "reference/setComponentVisibility",
    "user/revokeApp",
    "admin/markReady",
  ];

  const answers = await Promise.all(
    paths.map(async (path) => await call(path, JSON.stringify({ json: { not: "valid input" } }))),
  );

  assert.deepEqual(
    answers.map((answer) => [answer.status, answer.body?.json.code]),
    paths.map(() => [401, "UNAUTHORIZED"]),
  );
});

test("a signed-in account that isn't the admin is FORBIDDEN an admin procedure", async () => {
  const auth = getAuth();
  const email = "member@example.com";
  const otp = await auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });
  const signedIn = await auth.api.signInEmailOTP({ body: { email, otp }, returnHeaders: true });

  const cookie = signedIn.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ");

  const answer = await call(
    "admin/requests",
    JSON.stringify({ json: {} }),
    new Headers({ cookie }),
  );

  assert.equal(answer.status, 403);
  assert.equal(answer.body?.json.code, "FORBIDDEN");
});

test("a public procedure validates its input for anyone", async () => {
  const answer = await call("reference/prepare", JSON.stringify({ json: { files: "not a list" } }));

  assert.equal(answer.status, 400);
  assert.equal(answer.body?.json.code, "BAD_REQUEST");
});
