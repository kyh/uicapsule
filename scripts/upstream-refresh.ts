import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

import { del, list, put } from "@vercel/blob";
import { consola } from "consola";
import { z } from "zod";

import { componentMetaSchema } from "../apps/web/src/lib/references/component-schema.ts";
import { assetsUrl } from "./blob-env.ts";
import { blobEnv, gitEnv } from "./env.ts";
import { inOrder } from "./in-order.ts";
import {
  COPIES,
  copyOf,
  filesStillNamed,
  repositoriesOf,
  sourcesOf,
  unusedCopies,
  UPSTREAM_LOCK,
  upstreamLockSchema,
} from "./upstream-copies.ts";
import type { RepositoryAtCommit, UpstreamLock } from "./upstream-copies.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const REFERENCES = path.join(ROOT, "references");
const UPLOADS_AT_ONCE = 16;

const { report } = parseArgs({ options: { report: { type: "string" } } }).values;
const assets = await assetsUrl(blobEnv());

const gitBytes = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, env: gitEnv(), maxBuffer: Number.POSITIVE_INFINITY });

const git = (cwd: string, ...args: string[]) =>
  gitBytes(cwd, ...args)
    .toString("utf-8")
    .trim();

const remoteOf = (repository: string) => `https://github.com/${repository}`;

const latestOf = (repository: string) => {
  try {
    return z
      .hash("sha1")
      .parse(git(ROOT, "ls-remote", remoteOf(repository), "HEAD").split("\t", 1)[0]);
  } catch {
    return null;
  }
};

const storedKeys = async (cursor?: string): Promise<string[]> => {
  const page = await list({ cursor, prefix: COPIES });
  const keys = page.blobs.map((blob) => blob.pathname);

  return page.hasMore ? [...keys, ...(await storedKeys(page.cursor))] : keys;
};

const inTempRepository = async <T>(work: (dir: string) => T | Promise<T>) => {
  const dir = mkdtempSync(path.join(tmpdir(), "uicapsule-upstream-"));

  try {
    return await work(dir);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

const FILE_ENTRY = /^100(?:644|755) blob (?<object>[\da-f]+)\t(?<file>.+)$/su;

// WARNING: read upstream files as git objects, never from a checkout, where a symlink could name a file of ours.
const fetchCommit = (
  dir: string,
  { commit, repository }: RepositoryAtCommit,
  ...options: string[]
) => {
  git(dir, "init", "--quiet");
  git(dir, "fetch", "--quiet", "--depth", "1", ...options, remoteOf(repository), commit);
};

const listFiles = (dir: string, at: RepositoryAtCommit) => {
  fetchCommit(dir, at, "--filter=blob:none");

  return new Map(
    git(dir, "ls-tree", "-r", "-z", at.commit)
      .split("\0")
      .flatMap((line) => {
        const { file, object } = FILE_ENTRY.exec(line)?.groups ?? {};

        return file === undefined || object === undefined ? [] : [[file, object] as const];
      }),
  );
};

const upload = async (
  dir: string,
  at: RepositoryAtCommit,
  files: readonly (readonly [string, string])[],
) => {
  fetchCommit(dir, at);

  const lanes = Array.from({ length: UPLOADS_AT_ONCE }, (_, lane) =>
    files.filter((_file, index) => index % UPLOADS_AT_ONCE === lane),
  );

  await Promise.all(
    lanes.map(async (lane) => {
      await inOrder(lane, async ([file, object]) => {
        await put(`${copyOf(at)}${file}`, gitBytes(dir, "cat-file", "blob", object), {
          access: "public",
          addRandomSuffix: false,
          contentType: path.extname(file) === "" ? "text/plain" : undefined,
        });
      });
    }),
  );
};

const sourceOf = (slug: string) =>
  readdirSync(path.join(REFERENCES, slug), { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/u.test(entry.name))
    .map((entry) => readFileSync(path.join(REFERENCES, slug, entry.name), "utf-8"))
    .join("\n");

const lockPath = (slug: string) => path.join(REFERENCES, slug, UPSTREAM_LOCK);

const readLock = (slug: string) =>
  existsSync(lockPath(slug))
    ? upstreamLockSchema.parse(JSON.parse(readFileSync(lockPath(slug), "utf-8")))
    : {};

const components = readdirSync(REFERENCES).flatMap((slug) => {
  const file = path.join(REFERENCES, slug, "meta.json");

  if (!existsSync(file)) {
    return [];
  }

  const meta = componentMetaSchema.parse(JSON.parse(readFileSync(file, "utf-8")));
  const upstream = meta.type === "local" ? meta.upstream : undefined;
  const repositories = repositoriesOf(upstream?.registries ?? {});

  return repositories.length === 0 ? [] : [{ repositories, slug }];
});

const stored = await storedKeys();
const storedSet = new Set(stored);
const notes: string[] = [];

const note = (line: string) => {
  notes.push(`- ${line}`);
  consola.info(line);
};

const problemWith = (
  at: RepositoryAtCommit,
  files: ReadonlyMap<string, string>,
  locked: string | undefined,
) => {
  if (![...files.keys()].some((file) => /^(?:licen[cs]e|copying)/iu.test(file))) {
    return "has no license file, so we can't keep a copy";
  }

  if (locked === undefined) {
    return null;
  }

  const prefix = copyOf({ ...at, commit: locked });

  const gone = filesStillNamed(
    stored.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length)),
    new Set(files.keys()),
    sourceOf(at.slug),
  );

  return gone.length === 0
    ? null
    : `no longer has ${gone.join(", ")}, which references/${at.slug} loads`;
};

const refresh = async (slug: string, registry: string, repository: string, lock: UpstreamLock) => {
  const locked = lock[registry]?.commit;
  const commit = latestOf(repository);
  const name = `[${slug}/${registry}](${remoteOf(repository)})`;

  if (commit === null) {
    if (locked === undefined) {
      throw new Error(`${repository} can't be read, and there is no copy of it`);
    }

    note(`${name} can't be reached. It stays at ${locked.slice(0, 7)}, which our copy serves.`);

    return locked;
  }

  const at = { commit, registry, repository, slug };

  const files = await inTempRepository((dir) => listFiles(dir, at));
  const problem = problemWith(at, files, locked);

  if (problem !== null) {
    if (locked === undefined) {
      throw new Error(`${repository} ${problem}`);
    }

    process.exitCode = 1;
    note(`**${name} ${problem}.** It stays at ${locked.slice(0, 7)} until someone fixes that.`);

    return locked;
  }

  const missing = [...files].filter(([file]) => !storedSet.has(`${copyOf(at)}${file}`));

  if (missing.length > 0) {
    await inTempRepository(async (dir) => {
      await upload(dir, at, missing);
    });
  }

  consola.success(`${slug}/${registry} ${commit.slice(0, 7)}: ${missing.length} files copied`);

  if (locked !== undefined && locked !== commit) {
    note(
      `${name} moved: [${locked.slice(0, 7)} → ${commit.slice(0, 7)}](${remoteOf(repository)}/compare/${locked}...${commit})`,
    );
  }

  return commit;
};

const locks: { lock: UpstreamLock; slug: string }[] = [];

await inOrder(components, async ({ repositories, slug }) => {
  const before = readLock(slug);
  const lock: UpstreamLock = {};

  await inOrder(repositories, async ([registry, repository]) => {
    const commit = await refresh(slug, registry, repository, before);

    lock[registry] = {
      commit,
      sources: sourcesOf({ commit, registry, repository, slug }, assets),
    };
  });

  writeFileSync(lockPath(slug), `${JSON.stringify(lock, null, 2)}\n`);
  locks.push({ lock, slug });
});

git(ROOT, "fetch", "--quiet", "origin", "main");

const liveLocks = git(ROOT, "ls-tree", "-r", "--name-only", "FETCH_HEAD", "references")
  .split("\n")
  .filter((file) => path.basename(file) === UPSTREAM_LOCK)
  .map((file) => ({
    lock: upstreamLockSchema.parse(JSON.parse(git(ROOT, "show", `FETCH_HEAD:${file}`))),
    slug: path.basename(path.dirname(file)),
  }));

const unused = unusedCopies(stored, [...locks, ...liveLocks]);

if (unused.length > 0) {
  await del(unused);
  consola.success(`${unused.length} files of older copies deleted`);
}

if (report !== undefined) {
  writeFileSync(report, notes.length === 0 ? "Nothing moved upstream.\n" : `${notes.join("\n")}\n`);
}
