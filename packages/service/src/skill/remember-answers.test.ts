import assert from "node:assert/strict";
import { test } from "node:test";

import type { MemberSkillsAnswer } from "./maker.ts";
import { rememberAnswers } from "./remember-answers.ts";

const MINUTE_MS = 60 * 1000;

const maker = () => {
  const asked: string[] = [];
  const refused = new Set<string>();

  const read = rememberAnswers(async (token) => {
    asked.push(token);

    return await Promise.resolve<MemberSkillsAnswer>(
      refused.has(token)
        ? { kind: "refused", reason: "membership" }
        : { kind: "skills", skills: [{ files: [], name: `of-${token}` }] },
    );
  });

  return { asked, read, refused };
};

test("asks once per token, for reads one after another and at the same time", async () => {
  const { asked, read } = maker();

  const [first, second] = await Promise.all([read("ada"), read("ada")]);
  assert.deepEqual(first, { kind: "skills", skills: [{ files: [], name: "of-ada" }] });
  assert.deepEqual(second, first);
  assert.deepEqual(await read("ada"), first);
  assert.deepEqual(asked, ["ada"]);

  assert.deepEqual(await read("bob"), { kind: "skills", skills: [{ files: [], name: "of-bob" }] });
  assert.deepEqual(asked, ["ada", "bob"]);
});

test("a membership that ends stops opening skills within five minutes", async (context) => {
  context.mock.timers.enable({ apis: ["Date"] });
  const { asked, read, refused } = maker();

  const kindFor = async (token: string) => {
    const { kind } = await read(token);

    return kind;
  };

  await read("ada");
  refused.add("ada");

  context.mock.timers.tick(4 * MINUTE_MS);
  assert.equal(await kindFor("ada"), "skills");

  context.mock.timers.tick(MINUTE_MS);
  assert.equal(await kindFor("ada"), "refused");

  refused.clear();
  assert.equal(await kindFor("ada"), "skills");
  assert.equal(asked.length, 3);
});

test("forgets the oldest token's skills once it remembers many", async () => {
  const { asked, read } = maker();

  for (let index = 0; index <= 50; index += 1) {
    // oxlint-disable-next-line no-await-in-loop -- the order they are asked in is what is tested
    await read(`token-${index}`);
  }

  await read("token-50");
  assert.equal(asked.length, 51);

  await read("token-0");
  assert.equal(asked.length, 52);
});
