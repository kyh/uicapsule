import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { z } from "zod";

import { readRepoSkill } from "../references/skills-fs.ts";

import { REPO_SKILLS, skillCatalog, skillUri } from "./mcp-skills.ts";

const sha256 = (text: string) => `sha256:${createHash("sha256").update(text).digest("hex")}`;

/** Written in this repo, so no upstream pins them. */
const OWN_SKILLS = ["visually-align"];

const skills = await Promise.all(REPO_SKILLS.map(readRepoSkill));

describe("mcp skills", () => {
  test("lists each skill by its SKILL.md, with every file's digest and size", async () => {
    const catalog = await skillCatalog(skills);

    assert.deepEqual(
      catalog.map(({ uri }) => uri),
      skills.map((skill) => skillUri(skill)),
    );

    for (const skill of skills) {
      const entry = catalog.find(({ uri }) => uri === skillUri(skill));

      assert.deepEqual(entry?.frontmatter, { description: skill.description, name: skill.name });
      assert.deepEqual(
        entry?.resources,
        skill.files.map((file) => ({
          digest: sha256(file.text),
          size: Buffer.byteLength(file.text),
          uri: skillUri(skill, file.path),
        })),
      );
    }
  });

  test("serves each repo skill from skills/ with SKILL.md first and unique names", () => {
    assert.equal(new Set(skills.map((skill) => skill.name)).size, skills.length);

    for (const skill of skills) {
      assert.equal(skill.files[0]?.path, "SKILL.md", skill.name);
    }
  });

  test("serves the scripts and pages a skill runs, not only its Markdown", () => {
    const extractTaste = skills.find((skill) => skill.name === "extract-taste");

    assert.deepEqual(
      extractTaste?.files.map((file) => [file.path, file.mimeType]),
      [
        ["SKILL.md", "text/markdown"],
        ["canvas/canvas.js", "text/javascript"],
        ["canvas/index.html", "text/html"],
        ["measure.mjs", "text/javascript"],
      ],
    );
  });

  test("reads a quoted frontmatter description without its quotes", () => {
    const extractTaste = skills.find((skill) => skill.name === "extract-taste");

    assert.match(extractTaste?.description ?? "", /^Turn any visual reference.*taste\/\.$/u);
  });

  test("reads a description folded over indented lines as one line", () => {
    const composition = skills.find((skill) => skill.name === "vercel-composition-patterns");

    assert.match(
      composition?.description ?? "",
      /^React composition patterns that scale\. .* API changes\.$/u,
    );
    assert.doesNotMatch(composition?.description ?? "", /\n|\s{2}/u);
  });

  test("every sibling a served skill links to is served too", () => {
    const served = new Set(
      skills.flatMap((skill) => skill.files.map((file) => skillUri(skill, file.path))),
    );

    for (const skill of skills) {
      for (const file of skill.files) {
        for (const match of file.text.matchAll(
          /\.\.\/(?<sibling>[a-z0-9-]+)\/(?<target>[\w./-]+\.md)/gu,
        )) {
          const uri = `skill://${match.groups?.sibling}/${match.groups?.target}`;
          assert.ok(served.has(uri), `${skill.name}/${file.path} links to unserved ${uri}`);
        }
      }
    }
  });

  test("REPO_SKILLS is exactly skills/: what skills-lock.json pins, and our own", async () => {
    const root = path.resolve(process.cwd(), "..", "..");

    const lock = z
      .object({ skills: z.record(z.string(), z.unknown()) })
      .parse(JSON.parse(await readFile(path.join(root, "skills-lock.json"), "utf-8")));

    const entries = await readdir(path.join(root, "skills"), { withFileTypes: true });
    const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

    const served = REPO_SKILLS.toSorted();

    assert.deepEqual(folders.toSorted(), served);
    assert.deepEqual([...Object.keys(lock.skills), ...OWN_SKILLS].toSorted(), served);
  });
});
