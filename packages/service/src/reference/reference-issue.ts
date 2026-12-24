import "server-only";
import { referenceContentType } from "@repo/contract/reference/reference-schema";
import type { CreateReferenceInput } from "@repo/contract/reference/reference-schema";
import { ORPCError } from "@orpc/server";

import { githubAccessFromEnv } from "../github/github-access.ts";
import type { GitHubAccess } from "../github/github-access.ts";
import { createRequestIssue } from "../github/github-issue.ts";
import { postUserAttachment } from "../github/github-upload.ts";
import { assetsUrl, deletePrefix } from "../storage/blob.ts";

const unavailable = () =>
  new ORPCError("SERVICE_UNAVAILABLE", {
    message: "Unable to file the request. Try again later.",
  });

const copyToGitHub = async (prefix: string, name: string, token: string) => {
  const file = await fetch(`${assetsUrl()}/${prefix}/${name}`);

  if (!file.ok) {
    console.error("[reference-issue] upload unreadable", prefix, name, file.status);
    throw unavailable();
  }

  const posted = await postUserAttachment({
    body: await file.blob(),
    name,
    token,
    type: referenceContentType(name) ?? "application/octet-stream",
  });

  if (posted.kind !== "uploaded") {
    console.error("[reference-issue] attachment failed", posted.kind, posted.cause);
    throw unavailable();
  }

  return posted.url;
};

const copyIfPossible = async (prefix: string, name: string, token: string) => {
  try {
    return await copyToGitHub(prefix, name, token);
  } catch {
    return null;
  }
};

/**
 * Files a visitor's reference as a `request` issue: copies the files uploaded under
 * `prefix` into GitHub's attachment store, so the issue shows them inline, files the issue, then
 * deletes the uploads, since the issue is now the only record; a delete that fails is logged, not
 * thrown, or the visitor would file the same request again. A file the server imported from a
 * link (`imported`) that GitHub won't take is left out rather than failing the request, which
 * still carries the link; a visitor's own upload that fails stops it.
 */
export const fileReferenceIssue = async (
  prefix: string,
  { author, credit, description, files, name, links, source, tags }: CreateReferenceInput,
  {
    access = githubAccessFromEnv,
    imported = false,
  }: { access?: GitHubAccess; imported?: boolean } = {},
) => {
  const { token } = access;

  if (token === undefined) {
    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: "Requests are temporarily unavailable. Try again later.",
    });
  }

  const copied = await Promise.all(
    files.map(async (file) =>
      imported
        ? await copyIfPossible(prefix, file, token)
        : await copyToGitHub(prefix, file, token),
    ),
  );

  const attachments = copied.filter((url) => url !== null);

  const issue = await createRequestIssue(
    { attachments, author, credit, description, name, links, source, tags },
    access,
  );

  if (files.length > 0) {
    try {
      await deletePrefix(prefix);
    } catch (error) {
      console.error("[reference-issue] uploads not deleted", prefix, error);
    }
  }

  return issue;
};
