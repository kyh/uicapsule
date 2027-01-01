import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { del, list, put } from "@vercel/blob";
import { consola } from "consola";
import { z } from "zod";

import {
  copyOf,
  COPIES,
  FINKELMAN_SETS,
  repositoryOf,
  revisionOf,
} from "../references/finkelman-ui/finkelman-sets.ts";
import type { FinkelmanSet } from "../references/finkelman-ui/finkelman-sets.ts";
import { contentTypeFor } from "./blob-env.ts";
import { inOrder } from "./in-order.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const REVISIONS = "references/finkelman-ui/revisions.json";

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf-8" }).trim();

const remoteOf = (set: FinkelmanSet) => `https://github.com/${repositoryOf(set)}`;

const latestOf = (set: FinkelmanSet) =>
  z.hash("sha1").parse(git(ROOT, "ls-remote", remoteOf(set), "HEAD").split("\t", 1)[0]);

const storedKeys = async (cursor?: string): Promise<string[]> => {
  const page = await list({ cursor, prefix: COPIES });
  const keys = page.blobs.map((blob) => blob.pathname);

  return page.hasMore ? [...keys, ...(await storedKeys(page.cursor))] : keys;
};

const filesOf = (set: FinkelmanSet, checkout: string) => {
  const scripts = new Set(set.controls.map((control) => control.file));
  const missing = [...scripts].filter((file) => !existsSync(path.join(checkout, file)));

  if (missing.length > 0) {
    throw new Error(`${set.id} no longer has ${missing.join(", ")}: update finkelman-sets.ts`);
  }

  const notices = readdirSync(checkout).filter((file) => /licen[cs]e|credits/iu.test(file));

  const assets = (set.folders ?? []).flatMap((folder) =>
    readdirSync(path.join(checkout, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.relative(checkout, path.join(entry.parentPath, entry.name))),
  );

  return [...scripts, ...notices, ...assets];
};

const copy = async (set: FinkelmanSet, revision: string, stored: ReadonlySet<string>) => {
  const checkout = mkdtempSync(path.join(tmpdir(), "uicapsule-finkelman-"));

  try {
    git(checkout, "init", "--quiet");
    git(checkout, "fetch", "--quiet", "--depth", "1", remoteOf(set), revision);
    git(checkout, "checkout", "--quiet", "FETCH_HEAD");

    const files = filesOf(set, checkout).filter(
      (file) => !stored.has(`${copyOf(set, revision)}${file}`),
    );

    await Promise.all(
      files.map(async (file) => {
        await put(`${copyOf(set, revision)}${file}`, readFileSync(path.join(checkout, file)), {
          access: "public",
          addRandomSuffix: false,
          contentType: path.extname(file) === "" ? "text/plain" : contentTypeFor(file),
        });
      }),
    );
    consola.success(`${set.id} ${revision.slice(0, 7)}: ${files.length} files copied`);
  } finally {
    rmSync(checkout, { force: true, recursive: true });
  }
};

const stored = new Set(await storedKeys());
const latest = new Map<string, string>();

await inOrder(FINKELMAN_SETS, async (set) => {
  const revision = latestOf(set);

  await copy(set, revision, stored);
  latest.set(set.id, revision);

  if (revision !== revisionOf(set)) {
    consola.info(`${set.id} moved from ${revisionOf(set).slice(0, 7)}`);
  }
});

writeFileSync(
  path.join(ROOT, REVISIONS),
  `${JSON.stringify(Object.fromEntries(latest), null, 2)}\n`,
);

git(ROOT, "fetch", "--quiet", "origin", "main");

const live = z
  .record(z.string(), z.string())
  .parse(JSON.parse(git(ROOT, "show", `FETCH_HEAD:${REVISIONS}`)));

const kept = FINKELMAN_SETS.flatMap((set) =>
  [latest.get(set.id), live[set.id]].flatMap((revision) =>
    revision === undefined ? [] : [copyOf(set, revision)],
  ),
);

const unused = [...stored].filter((key) => !kept.some((prefix) => key.startsWith(prefix)));

if (unused.length > 0) {
  await del(unused);
  consola.success(`${unused.length} files of older copies deleted`);
}
