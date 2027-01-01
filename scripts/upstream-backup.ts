import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { put } from "@vercel/blob";
import { consola } from "consola";

import { componentMetaSchema } from "../apps/web/src/lib/references/component-schema.ts";
import { assetsUrl } from "./blob-env.ts";
import { blobEnv, gitEnv } from "./env.ts";
import { inOrder } from "./in-order.ts";

const REFERENCES = path.resolve(import.meta.dirname, "../references");
const UPLOADS_AT_ONCE = 16;
const DAY_SECONDS = 86_400;

const COMMIT_FILE = ".uicapsule-commit";

const assets = await assetsUrl(blobEnv());

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, env: gitEnv(), maxBuffer: Number.POSITIVE_INFINITY });

const repositoriesOf = (slug: string) => {
  const file = path.join(REFERENCES, slug, "meta.json");

  if (!existsSync(file)) {
    return [];
  }

  const meta = componentMetaSchema.parse(JSON.parse(readFileSync(file, "utf-8")));
  const registries = meta.type === "local" ? (meta.upstream?.registries ?? {}) : {};

  return Object.values(registries).filter((address) => /^[\w.-]+\/[\w.-]+$/u.test(address));
};

const store = async (key: string, body: Buffer | string) => {
  await put(`upstream/${key}`, body, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: DAY_SECONDS,
    contentType: path.extname(key) === "" ? "text/plain" : undefined,
  });
};

const backedUpCommit = async (repository: string) => {
  const response = await fetch(
    `${assets}/upstream/${repository}/${COMMIT_FILE}?check=${Date.now()}`,
  );

  return response.ok ? await response.text() : null;
};

const FILE_ENTRY = /^100(?:644|755) blob (?<object>[\da-f]+)\t(?<file>.+)$/su;

// WARNING: read upstream files as git objects, never from a checkout, where a symlink could name a file of ours.
const backUp = async (repository: string, dir: string) => {
  const remote = `https://github.com/${repository}`;
  const [commit = ""] = git(dir, "ls-remote", remote, "HEAD").toString("utf-8").split("\t", 1);

  if (commit === (await backedUpCommit(repository))) {
    return "already up to date";
  }

  git(dir, "init", "--quiet");
  git(dir, "fetch", "--quiet", "--depth", "1", remote, commit);

  const files = git(dir, "ls-tree", "-r", "-z", commit)
    .toString("utf-8")
    .split("\0")
    .flatMap((line) => {
      const { file, object } = FILE_ENTRY.exec(line)?.groups ?? {};

      return file === undefined || object === undefined ? [] : [{ file, object }];
    });

  if (!files.some(({ file }) => /^(?:licen[cs]e|copying)/iu.test(file))) {
    throw new Error("no license file, so we can't keep a copy");
  }

  const lanes = Array.from({ length: UPLOADS_AT_ONCE }, (_, lane) =>
    files.filter((_file, index) => index % UPLOADS_AT_ONCE === lane),
  );

  await Promise.all(
    lanes.map(async (lane) => {
      await inOrder(lane, async ({ file, object }) => {
        await store(`${repository}/${file}`, git(dir, "cat-file", "blob", object));
      });
    }),
  );

  // WARNING: write the commit last, or a backup cut short would pass for a complete one.
  await store(`${repository}/${COMMIT_FILE}`, commit);

  return `${files.length} files`;
};

const repositories = [...new Set(readdirSync(REFERENCES).flatMap(repositoriesOf))];

await inOrder(repositories, async (repository) => {
  const dir = mkdtempSync(path.join(tmpdir(), "uicapsule-upstream-"));

  try {
    consola.success(`${repository}: ${await backUp(repository, dir)}`);
  } catch (error) {
    process.exitCode = 1;
    consola.error(`${repository}: not backed up; any earlier backup stays.`, error);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});
