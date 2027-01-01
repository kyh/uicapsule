import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { put } from "@vercel/blob";
import { consola } from "consola";
import { parseSync } from "oxc-parser";
import { z } from "zod";

import { assetsUrl } from "./blob-env.ts";
import { blobEnv, gitEnv } from "./env.ts";
import { inOrder } from "./in-order.ts";
import {
  SOURCE_FILE,
  isLicense,
  isSource,
  readBuiltOn,
  readComponentMetas,
  upstreamSourceSchema,
  writeUpstreamSource,
} from "./upstream-source.ts";
import type { UpstreamSource } from "./upstream-source.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const UPLOADS_AT_ONCE = 16;
const DAY_SECONDS = 86_400;

const COMMIT_FILE = ".uicapsule-commit";

const assets = await assetsUrl(blobEnv());

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, env: gitEnv(), maxBuffer: Number.POSITIVE_INFINITY });

const showcased = new Set(
  readComponentMetas()
    .flatMap(({ meta }) =>
      Object.values(meta.type === "local" ? (meta.upstream?.registries ?? {}) : {}),
    )
    .filter((address) => /^[\w.-]+\/[\w.-]+$/u.test(address)),
);

const components = readBuiltOn();
const builtOnRepositories = new Set(components.map(({ builtOn }) => builtOn.repository));

const store = async (key: string, body: Buffer | string) => {
  await put(`upstream/${key}`, body, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: DAY_SECONDS,
    contentType: path.extname(key) === "" ? "text/plain" : undefined,
  });
};

const read = async (repository: string, file: string) => {
  const response = await fetch(`${assets}/upstream/${repository}/${file}?check=${Date.now()}`);

  return response.ok ? await response.text() : null;
};

const backedUpCommit = async (repository: string) => {
  if (!builtOnRepositories.has(repository)) {
    return await read(repository, COMMIT_FILE);
  }

  const source = await read(repository, SOURCE_FILE);

  return source === null ? null : upstreamSourceSchema.parse(JSON.parse(source)).commit;
};

const runScript = (script: string, ...args: string[]) => {
  execFileSync(process.execPath, [path.join("scripts", script), ...args], {
    cwd: REPO_ROOT,
    stdio: "inherit",
  });
};

// WARNING: only typecheck and bundle upstream code here, never run it: this process holds the Blob token.
const checkCompiles = (repository: string, source: UpstreamSource) => {
  for (const { builtOn, slug } of components.filter(
    (component) => component.builtOn.repository === repository,
  )) {
    const out = mkdtempSync(path.join(tmpdir(), "uicapsule-bundle-"));

    try {
      writeUpstreamSource(slug, builtOn, source);
      runScript("typecheck-references.ts", slug);
      runScript("bundle-component.ts", `references/${slug}`, "--out", out, "--asset-base", "/");
    } finally {
      rmSync(out, { force: true, recursive: true });
    }
  }
};

const registrySchema = z.object({
  items: z.array(z.object({ files: z.array(z.object({ path: z.string() })).default([]) })),
});

const checkServedScripts = (files: ReadonlyMap<string, () => string>) => {
  const registry = files.get("registry.json");

  const listed = registry
    ? registrySchema.parse(JSON.parse(registry())).items.flatMap((item) => item.files)
    : [];

  const served = new Set([
    ...listed.map((file) => path.posix.normalize(file.path)),
    ...[...files.keys()].filter((file) => !file.includes("/")),
  ]);

  for (const file of served) {
    const contents = files.get(file);

    if (!contents) {
      throw new Error(`registry.json lists ${file}, which isn't there`);
    }

    const [error] = /\.(?:[cm]?[jt]s|[jt]sx)$/u.test(file)
      ? parseSync(file, contents(), { sourceType: "unambiguous" }).errors
      : [];

    if (error) {
      throw new Error(`${file} doesn't parse: ${error.message}`);
    }
  }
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

  if (!files.some(({ file }) => isLicense(file))) {
    throw new Error("no license file, so we can't keep a copy");
  }

  const contents = (object: string) => git(dir, "cat-file", "blob", object);

  if (showcased.has(repository)) {
    checkServedScripts(
      new Map(files.map(({ file, object }) => [file, () => contents(object).toString("utf-8")])),
    );
  }

  const source = {
    commit,
    files: Object.fromEntries(
      files
        .filter(({ file }) => builtOnRepositories.has(repository) && isSource(file))
        .map(({ file, object }) => [file, contents(object).toString("utf-8")]),
    ),
  } satisfies UpstreamSource;

  checkCompiles(repository, source);

  const lanes = Array.from({ length: UPLOADS_AT_ONCE }, (_, lane) =>
    files.filter((_file, index) => index % UPLOADS_AT_ONCE === lane),
  );

  await Promise.all(
    lanes.map(async (lane) => {
      await inOrder(lane, async ({ file, object }) => {
        await store(`${repository}/${file}`, contents(object));
      });
    }),
  );

  // WARNING: write the commit last, or a backup cut short would pass for a complete one.
  await (builtOnRepositories.has(repository)
    ? store(`${repository}/${SOURCE_FILE}`, JSON.stringify(source))
    : store(`${repository}/${COMMIT_FILE}`, commit));

  return `${files.length} files`;
};

const repositories = [...new Set([...showcased, ...builtOnRepositories])];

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
