import { z } from "zod";

import { backupFolder } from "./upstream.ts";

import type { BuiltOn, SourceFile } from "./component-schema.ts";

/** What a stored build is found by. It is written last, so a build is either whole or absent. */
export const STORED_BUILD_FILE = "build.json";

/** `bundle` is the folder in the assets store its script and stylesheet load from; `files` are the author's, by their path in the component. */
export const storedBuildSchema = z.object({
  bundle: z.string(),
  files: z.array(z.object({ code: z.string(), path: z.string() })),
});

export type StoredBuild = z.infer<typeof storedBuildSchema>;

/**
 * Where the backup keeps what it built of a component from its author's newer code, in a folder per commit of
 * ours. A deployment reads only its own commit's, so a build never meets a different layer: a pull request's
 * preview, a rollback and a deploy newer than the build each keep what they shipped with.
 */
export const storedBuildsFolder = (slug: string, { repository }: BuiltOn) =>
  `${backupFolder(repository)}/.uicapsule-builds/${slug}`;

/** The folder a component keeps its author's code in, named after the repository. */
export const builtOnFolder = ({ repository }: BuiltOn) =>
  repository.slice(repository.indexOf("/") + 1);

/** A component's files with its author's code taken from a stored build instead. */
export const withStoredFiles = (
  files: readonly SourceFile[],
  builtOn: BuiltOn,
  stored: StoredBuild,
) =>
  [
    ...files.filter((file) => !file.path.startsWith(`/${builtOnFolder(builtOn)}/`)),
    ...stored.files,
  ].toSorted((a, b) => a.path.localeCompare(b.path));
