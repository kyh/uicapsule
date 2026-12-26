import "server-only";
import type { CreateReferenceInput } from "@repo/contract/reference/reference-schema";
import type { SavedReference } from "@repo/contract/reference/reference-contract";

import { githubAccessFromEnv } from "../github/github-access.ts";
import type { GitHubAccess } from "../github/github-access.ts";
import { deletePrefix } from "../storage/blob.ts";
import {
  capturedOf,
  fallbackName,
  firstFilled,
  importMedia,
  learnedFrom,
  orNull,
  readSource,
} from "./reference-import.ts";
import { fileReferenceIssue } from "./reference-issue.ts";
import { sourceFor } from "./sources/read-link.ts";

const ISSUE_IMPORT_BYTES = 10 * 1024 * 1024;

const importLink = async (input: CreateReferenceInput) => {
  const post = await readSource(input);

  const files = await orNull(
    "media import",
    async () => await importMedia({ maxBytes: ISSUE_IMPORT_BYTES, userId: null }, input, post),
  );

  return { ...learnedFrom(input, post), files: files ?? [] };
};

type Load = (input: CreateReferenceInput) => Promise<Awaited<ReturnType<typeof importLink>> | null>;

const importForVisitor = async (input: CreateReferenceInput, load: Load) => {
  const [link] = input.links;

  if (
    input.files.length > 0 ||
    link === undefined ||
    (sourceFor(link)?.name ?? "page") === "page"
  ) {
    return null;
  }

  return await orNull("link import", async () => await load(input));
};

const fileWithImports = async (
  prefix: string,
  request: CreateReferenceInput,
  access: GitHubAccess,
) => {
  try {
    return await fileReferenceIssue(prefix, request, { access, imported: true });
  } catch (error) {
    await deletePrefix(prefix).catch(() => null);
    throw error;
  }
};

/**
 * Files a visitor's reference as a `request` issue on the repo. One with only a link a site's
 * source claims imports its media first (10MB, GitHub's attachment limit), so the issue carries it. The
 * import costs nothing more: `createReference` already counted the request.
 */
export const fileForVisitor = async (
  prefix: string,
  input: CreateReferenceInput,
  { access = githubAccessFromEnv, load = importLink }: { access?: GitHubAccess; load?: Load } = {},
) => {
  const imported = await importForVisitor(input, load);
  const captured = capturedOf(input);

  const request = {
    ...input,
    author: input.author ?? captured?.author ?? imported?.author ?? undefined,
    description: firstFilled(input.description, captured?.text, imported?.text).slice(0, 2000),
    name: firstFilled(input.name, fallbackName(input, imported)),
  };

  const issue =
    imported === null || imported.files.length === 0
      ? await fileReferenceIssue(prefix, request, { access })
      : await fileWithImports(prefix, { ...request, files: imported.files }, access);

  return { issueUrl: issue.html_url, savedTo: "github" } satisfies SavedReference;
};
