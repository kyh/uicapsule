import assert from "node:assert/strict";
import { existsSync, lstatSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { z } from "zod";

const readJson = async <T extends z.ZodType>(file: string, schema: T) =>
  schema.parse(JSON.parse(await readFile(file, "utf-8")));

test("every skill skills-lock.json installs lives in skills/, outside oxfmt, so it matches its locked hash", async () => {
  const lock = await readJson(
    "skills-lock.json",
    z.object({ skills: z.record(z.string(), z.object({ installMode: z.string() })) }),
  );

  const oxfmt = await readJson(".oxfmtrc.json", z.object({ ignorePatterns: z.array(z.string()) }));

  assert.ok(oxfmt.ignorePatterns.includes("/skills"), ".oxfmtrc.json must ignore /skills");

  for (const [name, entry] of Object.entries(lock.skills)) {
    assert.ok(existsSync(`skills/${name}/SKILL.md`), `skills/${name}/SKILL.md is missing`);
    assert.ok(
      lstatSync(`.claude/skills/${name}`).isSymbolicLink(),
      `.claude/skills/${name} must link to ../../skills/${name}`,
    );
    assert.equal(entry.installMode, "copy", `${name} must be installed with --copy`);
  }
});

test("skills/NOTICES.md, which the OpenAI plugin zip carries, names every locked skill", async () => {
  const lock = await readJson(
    "skills-lock.json",
    z.object({ skills: z.record(z.string(), z.unknown()) }),
  );

  const notices = await readFile("skills/NOTICES.md", "utf-8");

  for (const name of Object.keys(lock.skills)) {
    assert.ok(notices.includes(`\`${name}\``), `skills/NOTICES.md has no license line for ${name}`);
  }
});
