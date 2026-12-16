import "server-only";
import { ANONYMOUS_REFERENCES_PER_HOUR } from "@repo/contract/reference/reference-schema";
import type { CreateReferenceInput } from "@repo/contract/reference/reference-schema";
import type { SavedReference } from "@repo/contract/reference/reference-contract";

import { deletePrefix } from "../storage/blob.ts";
import { spendAnonymousWrite } from "./anonymous-limit.ts";
import { capturedOf, fallbackName, firstFilled, importLink } from "./reference-import.ts";
import { fileReferenceIssue } from "./reference-issue.ts";
import { sourceFor } from "./sources/read-link.ts";

const ISSUE_IMPORT_BYTES = 10 * 1024 * 1024;

const importForVisitor = async (input: CreateReferenceInput, headers: Headers | undefined) => {
  const [link] = input.links;

  if (
    headers === undefined ||
    input.files.length > 0 ||
    link === undefined ||
    (sourceFor(link)?.name ?? "page") === "page"
  ) {
    return null;
  }

  try {
    await spendAnonymousWrite(headers, ANONYMOUS_REFERENCES_PER_HOUR * 2);
  } catch {
    return null;
  }

  return await importLink({ maxBytes: ISSUE_IMPORT_BYTES, userId: null }, input);
};

const fileWithImports = async (prefix: string, request: CreateReferenceInput) => {
  try {
    return await fileReferenceIssue(prefix, request, { imported: true });
  } catch (error) {
    await deletePrefix(prefix).catch(() => null);
    throw error;
  }
};

/**
 * Files a visitor's reference as a `request` issue on the repo. One with only a link a site's
 * source claims imports its media first (10MB, GitHub's attachment limit; its own allowance of
 * anonymous writes), so the issue carries it.
 */
export const fileForVisitor = async (
  prefix: string,
  input: CreateReferenceInput,
  headers: Headers | undefined,
) => {
  const imported = await importForVisitor(input, headers);
  const captured = capturedOf(input);

  const request = {
    ...input,
    author: input.author ?? captured?.author ?? imported?.author ?? undefined,
    description: firstFilled(input.description, captured?.text, imported?.text).slice(0, 2000),
    name: firstFilled(input.name, fallbackName(input, imported)),
  };

  const issue =
    imported === null || imported.files.length === 0
      ? await fileReferenceIssue(prefix, request)
      : await fileWithImports(prefix, {
          ...request,
          files: imported.files.map((file) => file.name),
        });

  return { issueUrl: issue.html_url, savedTo: "github" } satisfies SavedReference;
};
