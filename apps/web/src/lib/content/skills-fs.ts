import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const skillsRoot = path.resolve(process.cwd(), "..", "..", "skills");

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const MIME_TYPES = new Map([
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".md", "text/markdown"],
  [".mjs", "text/javascript"],
  [".txt", "text/plain"],
  [".yaml", "application/yaml"],
]);

const mimeTypeOf = (file: string) => {
  const mimeType = MIME_TYPES.get(path.extname(file));

  if (mimeType === undefined) {
    throw new Error(`${file}: add its extension to MIME_TYPES, text formats only`);
  }

  return mimeType;
};

const unquote = (value: string) =>
  /^'(?<body>.*)'$/u.exec(value)?.groups?.body?.replaceAll("''", "'") ?? value;

/** A top-level scalar field, on one line or folded over the indented lines below `field:`. */
const frontmatterField = (text: string, field: string) => {
  const block = /^---\n(?<body>[\s\S]*?)\n---\n/u.exec(text)?.groups?.body ?? "";
  const lines = block.split("\n");
  const start = lines.findIndex((entry) => entry === `${field}:` || entry.startsWith(`${field}: `));

  if (start === -1) {
    return null;
  }

  const continuation = lines.slice(start + 1);
  const end = continuation.findIndex((entry) => !/^\s+\S/u.test(entry));
  const value = [
    lines[start]?.slice(field.length + 1),
    ...continuation.slice(0, end === -1 ? undefined : end),
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return value === "" ? null : unquote(value);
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

  return files.toSorted(
    (a, b) =>
      Number(b.path === "SKILL.md") - Number(a.path === "SKILL.md") || a.path.localeCompare(b.path),
  );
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
