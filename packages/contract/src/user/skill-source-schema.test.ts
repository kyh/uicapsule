import assert from "node:assert/strict";
import { test } from "node:test";

import { SKILL_SOURCES, connectSkillsSchema, skillSourceSchema } from "./skill-source-schema.ts";

const tokenFrom = (token: string) =>
  connectSkillsSchema.safeParse({ source: "interface-craft", token }).data?.token;

test("every source has a name and a page its token comes from", () => {
  assert.deepEqual(Object.keys(SKILL_SOURCES), skillSourceSchema.options);
});

test("takes a token alone, or the install command it came in", () => {
  assert.equal(tokenFrom("  abc.def-123\n"), "abc.def-123");
  assert.equal(tokenFrom("npx @interfacecraft/install@latest --token=abc.def"), "abc.def");
  assert.equal(tokenFrom('npx @interfacecraft/install --token "abc.def" '), "abc.def");
  assert.equal(tokenFrom("npx @animationsdev/install@latest --token=a-b._7Hx -y"), "a-b._7Hx");
});

test("refuses what can't be a token", () => {
  assert.equal(tokenFrom(""), undefined);
  assert.equal(tokenFrom("npx @interfacecraft/install@latest"), undefined);
  assert.equal(tokenFrom("abc\r\nX-Header: 1"), undefined);
});
