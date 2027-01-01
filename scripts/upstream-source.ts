import { execFileSync } from "node:child_process";
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { z } from "zod";

import { componentMetaSchema } from "../apps/web/src/lib/references/component-schema.ts";
import type { BuiltOn } from "../apps/web/src/lib/references/component-schema.ts";
import { builtOnFolder } from "../apps/web/src/lib/references/stored-build.ts";

const REFERENCES = path.resolve(import.meta.dirname, "../references");

/** The code of a repository a component is built on, as one file, so a reader never sees half an update. */
export const SOURCE_FILE = ".uicapsule-source.json";

export const upstreamSourceSchema = z.object({
  commit: z.string(),
  files: z.record(z.string(), z.string()),
});

export type UpstreamSource = z.infer<typeof upstreamSourceSchema>;

const LICENSE = /^(?:licen[cs]e|copying)[^/]*$/iu;

/** Whether a repository path is a license at its root. */
export const isLicense = (file: string) => LICENSE.test(file);

/** Whether a repository path belongs in its `SOURCE_FILE`. */
export const isSource = (file: string) => /\.tsx?$/u.test(file) || isLicense(file);

/** Every gallery component with its parsed `meta.json`. */
export const readComponentMetas = () =>
  readdirSync(REFERENCES).flatMap((slug) => {
    const file = path.join(REFERENCES, slug, "meta.json");

    return existsSync(file)
      ? [{ meta: componentMetaSchema.parse(JSON.parse(readFileSync(file, "utf-8"))), slug }]
      : [];
  });

/** The components built on someone else's code, each with where that code comes from. */
export const readBuiltOn = () =>
  readComponentMetas().flatMap(({ meta, slug }) =>
    meta.type === "local" && meta.builtOn ? [{ builtOn: meta.builtOn, slug }] : [],
  );

const THEME_COLOR =
  "(?:background|foreground|border|input|ring|destructive|(?:card|popover|primary|secondary|muted|accent)(?:-foreground)?)";

const COLOR_CLASS = new RegExp(
  `(?<=[\\s"':])(?<utility>(?:bg|text|border(?:-[a-z])?|ring|fill|stroke|decoration|outline|from|to|via|divide|caret)-)(?<color>${THEME_COLOR})(?=[\\s"'/!])`,
  "gu",
);

const COLOR_VARIABLE = new RegExp(`var\\(--color-(?<color>${THEME_COLOR})\\)`, "gu");

const ICON = /<IconPlaceholder\s(?<props>[^<>]*?)\/>/gu;
const ICON_IMPORT = /^import \{ IconPlaceholder \} from "[^"]+";$/mu;
const ICON_LIBRARY_PROP = /\b(?:lucide|tabler|hugeicons|phosphor|remixicon)="[^"]*"/gu;

/**
 * shadcn's own build step, for the two things its registry sources leave open: which icon library, and the
 * theme. Icons become lucide's, and theme colors read the component's own CSS variables.
 */
export const resolveShadcn = (code: string) => {
  const icons = new Set<string>();

  const withIcons = code.replaceAll(ICON, (match, props: string) => {
    const icon = /\blucide="(?<name>\w+)"/u.exec(props)?.groups?.name;

    if (icon === undefined) {
      return match;
    }

    icons.add(icon);
    const rest = props.replaceAll(ICON_LIBRARY_PROP, "").replaceAll(/\s+/gu, " ").trim();

    return rest === "" ? `<${icon} />` : `<${icon} ${rest} />`;
  });

  return withIcons
    .replace(ICON_IMPORT, `import { ${[...icons].toSorted().join(", ")} } from "lucide-react";`)
    .replaceAll(COLOR_CLASS, "$<utility>(--$<color>)")
    .replaceAll(COLOR_VARIABLE, "var(--$<color>)");
};

const IMPORT = /(?<before>\bfrom\s+|\bimport\s+|\bimport\()"(?<specifier>[^"]+)"/gu;

const importsOf = (code: string) =>
  [...code.matchAll(IMPORT)].map((match) => match.groups?.specifier ?? "");

const withoutExtension = (file: string) => file.replace(/\.tsx?$/u, "");

/**
 * The files `entries` need, by their path in our folder. `@/` is the repository's `src/`, each file is found
 * in the first of `roots` that holds it, and every import between them is rewritten to where it lands.
 */
export const collectSource = (
  files: ReadonlyMap<string, string>,
  { entries, roots }: { entries: readonly string[]; roots: readonly string[] },
) => {
  const landing = (file: string) => {
    const root = roots.find((candidate) => file.startsWith(`${candidate}/`));

    if (root === undefined) {
      throw new Error(`${file} is outside ${roots.join(" and ")}`);
    }

    return file.slice(root.length + 1);
  };

  const locate = (stem: string) =>
    [".ts", ".tsx", "/index.ts", "/index.tsx"]
      .map((ending) => `${stem}${ending}`)
      .find((file) => files.has(file));

  const resolveImport = (from: string, specifier: string) => {
    if (specifier.startsWith("@/")) {
      const file = locate(`src/${specifier.slice(2)}`);

      if (file === undefined) {
        throw new Error(`${from} imports ${specifier}, which the repository doesn't have`);
      }

      return file;
    }

    return specifier.startsWith(".")
      ? locate(path.posix.join(path.posix.dirname(from), specifier))
      : undefined;
  };

  const collected = new Map<string, string>();

  const queue = entries.map((entry) => {
    const file = roots
      .map((root) => locate(`${root}/${entry}`))
      .find((found) => found !== undefined);

    if (file === undefined) {
      throw new Error(`The repository has no ${entry} in ${roots.join(" or ")}`);
    }

    return file;
  });

  for (const file of queue) {
    const target = landing(file);

    if (!collected.has(target)) {
      const code = resolveShadcn(files.get(file) ?? "");
      queue.push(...importsOf(code).flatMap((specifier) => resolveImport(file, specifier) ?? []));

      collected.set(
        target,
        code.replaceAll(IMPORT, (match, before: string, specifier: string) => {
          const imported = resolveImport(file, specifier);

          if (imported === undefined) {
            return match;
          }

          const relative = path.posix.relative(
            path.posix.dirname(target),
            withoutExtension(landing(imported)),
          );

          return `${before}"${relative.startsWith(".") ? relative : `./${relative}`}"`;
        }),
      );
    }
  }

  return collected;
};

/**
 * The repository's files with our patch on them. The temporary folder becomes a repository of its
 * own, because `git apply` silently skips every file in a folder that another repository contains.
 */
export const patched = (
  files: Readonly<Record<string, string>>,
  patch: string,
  parent = tmpdir(),
) => {
  if (!existsSync(patch)) {
    return new Map(Object.entries(files));
  }

  const dir = mkdtempSync(path.join(parent, "uicapsule-patch-"));

  const touched = [...readFileSync(patch, "utf-8").matchAll(/^--- a\/(?<file>.+)$/gmu)].map(
    (match) => match.groups?.file ?? "",
  );

  try {
    for (const file of touched) {
      const code = files[file];

      if (code === undefined) {
        throw new Error(
          `${path.basename(patch)} changes ${file}, which the repository doesn't have`,
        );
      }

      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      writeFileSync(path.join(dir, file), code);
    }

    execFileSync("git", ["init", "--quiet"], { cwd: dir, stdio: "pipe" });

    execFileSync("git", ["apply", "--whitespace=nowarn", path.resolve(patch)], {
      cwd: dir,
      stdio: "pipe",
    });

    const changed = touched.map(
      (file) => [file, readFileSync(path.join(dir, file), "utf-8")] as const,
    );

    const skipped = changed.find(([file, code]) => code === files[file]);

    if (skipped) {
      throw new Error(`${path.basename(patch)} left ${skipped[0]} as it was`);
    }

    return new Map([...Object.entries(files), ...changed]);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

/** Where a component keeps the code it is built on: a folder named after the repository. */
export const upstreamFolder = (slug: string, builtOn: BuiltOn) =>
  path.join(REFERENCES, slug, builtOnFolder(builtOn));

const entriesOf = (slug: string, folder: string) => {
  const inside = `${folder}${path.sep}`;

  const entries = globSync("**/*.{ts,tsx}", {
    cwd: path.join(REFERENCES, slug),
    exclude: ["node_modules/**", `${path.basename(folder)}/**`],
  }).flatMap((name) => {
    const file = path.join(REFERENCES, slug, name);

    return importsOf(readFileSync(file, "utf-8"))
      .filter((specifier) => specifier.startsWith("."))
      .map((specifier) => path.resolve(path.dirname(file), specifier))
      .filter((target) => target.startsWith(inside))
      .map((target) => target.slice(inside.length).replaceAll(path.sep, "/"));
  });

  return [...new Set(entries)].toSorted();
};

/** Writes the code a component is built on into its folder, with our patch on it. */
export const writeUpstreamSource = (slug: string, builtOn: BuiltOn, source: UpstreamSource) => {
  const folder = upstreamFolder(slug, builtOn);
  const license = Object.keys(source.files).find(isLicense);

  const files = collectSource(patched(source.files, `${folder}.patch`), {
    entries: entriesOf(slug, folder),
    roots: builtOn.roots,
  });

  if (license !== undefined) {
    files.set("LICENSE.md", source.files[license] ?? "");
  }

  rmSync(folder, { force: true, recursive: true });

  for (const [name, contents] of files) {
    const file = path.join(folder, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, contents);
  }

  return files.size;
};
