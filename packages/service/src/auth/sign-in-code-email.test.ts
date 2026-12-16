import assert from "node:assert/strict";
import { test } from "node:test";
import { APIError } from "better-auth/api";

import {
  SIGN_IN_CODE_OFF_WARNING,
  sendSignInCodeEmail,
  signInCodeModeOf,
  signInCodeSenderOf,
} from "./sign-in-code-email.ts";

const SENDER = "UICapsule <hello@example.com>";

test("sign-in codes send once Resend and a sender are set, and otherwise log outside production only", () => {
  for (const production of [false, true]) {
    assert.equal(
      signInCodeModeOf({ AUTH_EMAIL_FROM: SENDER, RESEND_API_KEY: "test-key" }, production),
      "resend",
    );
  }

  for (const settings of [{}, { RESEND_API_KEY: "test-key" }, { AUTH_EMAIL_FROM: SENDER }]) {
    assert.equal(signInCodeModeOf(settings, false), "log");
    assert.equal(signInCodeModeOf(settings, true), "off");
  }

  assert.match(SIGN_IN_CODE_OFF_WARNING, /AUTH_EMAIL_FROM/u);
});

const collectingLog = () => {
  const logged: string[] = [];

  return {
    log: (message: string) => {
      logged.push(message);
    },
    logged,
  };
};

test("the development sender logs the code instead of calling Resend", async () => {
  const { log, logged } = collectingLog();

  await signInCodeSenderOf("log", {}, undefined, { log })({
    email: "dev@example.com",
    otp: "482913",
    type: "sign-in",
  });
  const [message] = logged;
  assert.equal(logged.length, 1);
  assert.ok(message !== undefined);
  assert.match(message, /dev@example\.com/u);
  assert.match(message, /482913/u);
});

test("the sender sends sign-in codes only", async () => {
  const { log, logged } = collectingLog();

  await Promise.all(
    (["email-verification", "forget-password", "change-email"] as const).map(async (type) => {
      await signInCodeSenderOf("log", {}, undefined, { log })({
        email: "dev@example.com",
        otp: "482913",
        type,
      });
    }),
  );

  assert.deepEqual(logged, []);
});

test("without email configuration, the sender sends nothing", async () => {
  const { log, logged } = collectingLog();

  await signInCodeSenderOf("off", {}, undefined, { log })({
    email: "dev@example.com",
    otp: "482913",
    type: "sign-in",
  });

  assert.deepEqual(logged, []);
});

test("code delivery reports provider and network failures", async () => {
  const settings = { AUTH_EMAIL_FROM: SENDER, RESEND_API_KEY: "test-key" };
  let received: Request | undefined;
  await sendSignInCodeEmail("dev@example.com", "482913", settings, async (input, init) => {
    received = new Request(input, init);

    return await Promise.resolve(Response.json({ id: "test-message" }));
  });
  assert.ok(received);
  assert.equal(received.url, "https://api.resend.com/emails");
  assert.equal(received.method, "POST");
  assert.equal(received.headers.get("authorization"), "Bearer test-key");
  const message: unknown = await received.json();
  assert.deepEqual(message, {
    from: SENDER,
    subject: "Your UICapsule sign-in code",
    text: "Your UICapsule sign-in code is 482913.\n\nIt expires in 5 minutes. If you didn't ask for it, ignore this email.",
    to: ["dev@example.com"],
  });

  await assert.rejects(
    sendSignInCodeEmail(
      "dev@example.com",
      "482913",
      settings,
      async () => await Promise.resolve(new Response(null, { status: 503 })),
    ),
    APIError,
  );
  await assert.rejects(
    sendSignInCodeEmail(
      "dev@example.com",
      "482913",
      settings,
      async () => await Promise.reject(new Error("Network unavailable")),
    ),
    APIError,
  );
  await assert.rejects(
    sendSignInCodeEmail("dev@example.com", "482913", { AUTH_EMAIL_FROM: SENDER }),
    APIError,
  );
});
