import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";

import { withSignInResult } from "./mcp-sign-in.ts";

const CHALLENGE = 'Bearer resource_metadata="https://uicapsule.test/.well-known/x"';

const post = (body: string) => new Request("https://uicapsule.test/mcp", { body, method: "POST" });

const refusal = (challenge: string) =>
  Response.json({ error: "refused" }, { headers: { "www-authenticate": challenge }, status: 401 });

const signInResult = z.object({
  id: z.literal(7),
  result: z.object({
    _meta: z.object({ "mcp/www_authenticate": z.tuple([z.string()]) }),
    isError: z.literal(true),
  }),
});

const challengeIn = async (response: Response) =>
  signInResult.parse(await response.json()).result._meta["mcp/www_authenticate"][0];

test("a challenge keeps its status and header, and its body repeats it with a reason", async () => {
  const response = await withSignInResult(post('{"id":7}'), refusal(CHALLENGE));

  assert.equal(response.status, 401);
  assert.equal(response.headers.get("www-authenticate"), CHALLENGE);
  assert.equal(
    await challengeIn(response),
    `${CHALLENGE}, error="invalid_token", error_description="Sign in to UICapsule to continue"`,
  );
});

test("a challenge that states its reason keeps it", async () => {
  const stated = `${CHALLENGE}, error="insufficient_scope", error_description="More"`;

  assert.equal(
    await challengeIn(await withSignInResult(post('{"id":7}'), refusal(stated))),
    stated,
  );
});

test("a batch, an unreadable body and a response without a challenge are left alone", async () => {
  const batch = refusal(CHALLENGE);
  const unreadable = refusal(CHALLENGE);
  const revoked = Response.json({ error: "revoked" }, { status: 401 });
  const served = Response.json({ ok: true });

  assert.equal(await withSignInResult(post('[{"id":7}]'), batch), batch);
  assert.equal(await withSignInResult(post("{"), unreadable), unreadable);
  assert.equal(await withSignInResult(post('{"id":7}'), revoked), revoked);
  assert.equal(await withSignInResult(post('{"id":7}'), served), served);
});
