import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { getCache } from "@vercel/functions";
import { z } from "zod";

import type { MemberSkillsAnswer } from "./maker.ts";
import { openToken } from "./sealed-token.ts";
import { skillReader } from "./skill-reader.ts";

const HOUR_MS = 60 * 60 * 1000;

const openMaker = () => {
  const asked: string[] = [];
  const refused = new Set<string>();

  const { ask, read } = skillReader(async (token) => {
    asked.push(token);

    return await Promise.resolve<MemberSkillsAnswer>(
      refused.has(token)
        ? { kind: "refused", reason: "membership" }
        : {
            kind: "skills",
            skills: [{ files: [{ path: "SKILL.md", text: `# ${token} ✓` }], name: "craft" }],
          },
    );
  });

  return { ask, asked, read, refused };
};

test("a member's skills are read from the kept copy, each token from its own", async () => {
  const { asked, read } = openMaker();
  const [ada, bob] = [randomUUID(), randomUUID()];

  const first = await read(ada);

  assert.deepEqual(first, {
    kind: "skills",
    skills: [{ files: [{ path: "SKILL.md", text: `# ${ada} ✓` }], name: "craft" }],
  });
  assert.deepEqual(await read(ada), first);
  assert.deepEqual(asked, [ada]);

  assert.notDeepEqual(await read(bob), first);
  assert.deepEqual(asked, [ada, bob]);
});

test("asking goes to the maker each time, and leaves a copy to read", async () => {
  const { ask, asked, read } = openMaker();
  const ada = randomUUID();

  await ask(ada);
  await ask(ada);
  await read(ada);

  assert.equal(asked.length, 2);
});

test("the copy lasts a day, and a refusal is never kept", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const { asked, read, refused } = openMaker();
  const ada = randomUUID();

  const kindNow = async () => {
    const { kind } = await read(ada);

    return kind;
  };

  await read(ada);
  refused.add(ada);

  context.mock.timers.tick(23 * HOUR_MS);
  assert.equal(await kindNow(), "skills");

  context.mock.timers.tick(HOUR_MS + 1);
  assert.equal(await kindNow(), "refused");
  assert.equal(await kindNow(), "refused");
  assert.equal(asked.length, 3);
});

test("what is kept shows neither the token nor the skills", async () => {
  const { ask } = openMaker();
  const ada = randomUUID();
  await ask(ada);

  const key = createHash("sha256").update(ada).digest("base64url");
  const entry = z.string().parse(await getCache({ namespace: "member-skills" }).get(key));

  assert.notEqual(openToken(entry, "member-skills", ada), null);
  assert.equal(openToken(entry, "member-skills", randomUUID()), null);
  assert.doesNotMatch(Buffer.from(entry, "base64url").toString("latin1"), /SKILL|craft/u);
});
