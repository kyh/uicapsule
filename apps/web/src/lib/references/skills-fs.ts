import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { frontmatterField, inSkillOrder, skillMimeType } from "./skill-files.ts";

const skillsRoot = path.resolve(process.cwd(), "..", "..", "skills");

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const mimeTypeOf = (file: string) => {
  const mimeType = skillMimeType(file);

  if (mimeType === null) {
    throw new Error(`${file}: add its extension to MIME_TYPES, text formats only`);
  }

  return mimeType;
};

const readSkillFiles = async (root: string) => {
  const files: { mimeType: string; path: string; text: string }[] = [];

  const walk = async (dir: string) => {
    const entries = await readdir(dir, { withFileTypes: true });
    await Promise.all(
      entries.map(async (entry) => {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          await walk(full);
        } else if (entry.isFile()) {
          const text = await readFile(full, "utf-8");
          files.push({
            mimeType: mimeTypeOf(full),
            path: path.relative(root, full).replaceAll("\\", "/"),
            text,
          });
        }
      }),
    );
  };

  await walk(root);

  return inSkillOrder(files);
};

/** Reads `skills/<name>/`: every file, SKILL.md first, and the name and description its frontmatter declares. */
export const readRepoSkill = async (name: string) => {
  if (!SKILL_NAME.test(name)) {
    throw new Error(`Invalid skill name: ${name}`);
  }

  const files = await readSkillFiles(path.join(skillsRoot, name));
  const [main] = files;
  const description = main?.path === "SKILL.md" ? frontmatterField(main.text, "description") : null;

  if (
    !main ||
    frontmatterField(main.text, "name") !== name ||
    description === null ||
    description === ""
  ) {
    throw new Error(`skills/${name}/SKILL.md needs name: ${name} and a description`);
  }

  return { description, files, name };
};
