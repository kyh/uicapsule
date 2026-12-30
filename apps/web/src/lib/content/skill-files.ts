import path from "node:path";

const MIME_TYPES = new Map([
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".json", "application/json"],
  [".md", "text/markdown"],
  [".mjs", "text/javascript"],
  [".txt", "text/plain"],
  [".yaml", "application/yaml"],
]);

/** The MIME type a skill's file is served as, or null when its extension isn't one of the text formats known here. */
export const skillMimeType = (file: string) => MIME_TYPES.get(path.extname(file)) ?? null;

const unquote = (value: string) => {
  const double = /^"(?<body>.*)"$/u.exec(value)?.groups?.body;

  return double === undefined
    ? (/^'(?<body>.*)'$/u.exec(value)?.groups?.body?.replaceAll("''", "'") ?? value)
    : double.replaceAll(/\\(?<escaped>["\\])/gu, "$<escaped>");
};

/** One field of a SKILL.md's frontmatter as one line, or null when it has none. */
export const frontmatterField = (text: string, field: string) => {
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
    .flatMap((part) => {
      const trimmed = part?.trim() ?? "";

      return trimmed === "" ? [] : [trimmed];
    })
    .join(" ");

  return value === "" ? null : unquote(value);
};

/** A skill's files in the order it is served: SKILL.md first, then by path. */
export const inSkillOrder = <T extends { path: string }>(files: readonly T[]) =>
  files.toSorted(
    (a, b) =>
      Number(b.path === "SKILL.md") - Number(a.path === "SKILL.md") || a.path.localeCompare(b.path),
  );
