import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { consola } from "consola";

import { gallerySlugSchema } from "../apps/web/src/lib/references/component-schema.ts";
import { ignoredDirectories, validateComponentDirectory } from "./component-validation.ts";

const referencesRoot = fileURLToPath(new URL("../references", import.meta.url));

const hasSource = async (slug: string) => {
  const names = await readdir(path.join(referencesRoot, slug));

  return names.some((name) => !ignoredDirectories.has(name));
};

const main = async () => {
  const entries = await readdir(referencesRoot, { withFileTypes: true });

  const candidates = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .toSorted();

  const sourced = await Promise.all(candidates.map(async (slug) => await hasSource(slug)));
  const slugs = candidates.filter((_, index) => sourced[index] === true);

  const results = await Promise.all(
    slugs.map(async (slug) => ({
      issues: gallerySlugSchema.safeParse(slug).success
        ? await validateComponentDirectory(path.join(referencesRoot, slug))
        : ["folder name: lowercase letters and digits in words joined by dashes, never ref_"],
      slug,
    })),
  );

  let failures = 0;

  for (const { slug, issues } of results) {
    for (const issue of issues) {
      consola.error(`references/${slug}: ${issue}`);
    }

    if (issues.length > 0) {
      failures += 1;
    }
  }

  if (failures > 0) {
    consola.error(`${failures} references failed validation.`);
    process.exitCode = 1;

    return;
  }

  consola.success(`Validated ${slugs.length} standalone references.`);
};

try {
  await main();
} catch (error) {
  consola.error(error);
  process.exitCode = 1;
}
