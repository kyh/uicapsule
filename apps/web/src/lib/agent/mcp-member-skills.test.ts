import assert from "node:assert/strict";
import { test } from "node:test";

import { asksForSkills, servableSkills } from "./mcp-member-skills.ts";
import { REPO_SKILLS, skillUri } from "./mcp-skills.ts";

const SKILL_MD = '---\nname: craft\ndescription: "Craft, by \\"Ada\\"."\n---\n\n# Craft\n';

interface Message {
  method: string;
  params?: { uri?: string };
}

const post = (body: Message | Message[]) =>
  new Request("https://uicapsule.test/mcp", { body: JSON.stringify(body), method: "POST" });

const read = (method: string, uri: string) => ({ method, params: { uri } });

test("serves a maker's skill with SKILL.md first and its quoted description plain", () => {
  const [skill, ...rest] = servableSkills([
    {
      files: [
        { path: "references/config.json", text: "{}" },
        { path: "SKILL.md", text: SKILL_MD },
        { path: "notes.unknown", text: "x" },
      ],
      name: "craft",
    },
  ]);

  assert.equal(rest.length, 0);
  assert.equal(skill?.description, 'Craft, by "Ada".');
  assert.deepEqual(
    skill.files.map((file) => [skillUri(skill, file.path), file.mimeType]),
    [
      ["skill://craft/SKILL.md", "text/markdown"],
      ["skill://craft/notes.unknown", "text/plain"],
      ["skill://craft/references/config.json", "application/json"],
    ],
  );
});

test("leaves out a skill that would take a repo skill's address, or that can't be listed", () => {
  const files = [{ path: "SKILL.md", text: SKILL_MD }];

  assert.deepEqual(servableSkills([{ files, name: REPO_SKILLS[0] }]), []);
  assert.deepEqual(servableSkills([{ files: [], name: "craft" }]), []);
  assert.deepEqual(
    servableSkills([{ files: [{ path: "SKILL.md", text: "# Craft" }], name: "craft" }]),
    [],
  );
});

test("the makers are asked only for a list, or for a skill the repo doesn't have", async () => {
  assert.equal(await asksForSkills(post({ method: "skills/list" })), true);
  assert.equal(await asksForSkills(post({ method: "resources/list", params: {} })), true);
  assert.equal(await asksForSkills(post(read("resources/read", "skill://craft/SKILL.md"))), true);
  assert.equal(
    await asksForSkills(
      post([{ method: "tools/list" }, read("skills/get", "skill://craft/SKILL.md")]),
    ),
    true,
  );

  assert.equal(
    await asksForSkills(post(read("resources/read", `skill://${REPO_SKILLS[0]}/SKILL.md`))),
    false,
  );
  assert.equal(await asksForSkills(post(read("resources/read", "ui://gallery"))), false);
  assert.equal(await asksForSkills(post({ method: "tools/list" })), false);
  assert.equal(await asksForSkills(new Request("https://uicapsule.test/mcp")), false);
});
