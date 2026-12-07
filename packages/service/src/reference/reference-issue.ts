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

/**
 * Files a visitor's reference as a `request` issue: copies the files uploaded under
 * `prefix` into GitHub's attachment store, so the issue shows them inline, files the issue, then
 * deletes the uploads, since the issue is now the only record.
 */
export const fileReferenceIssue = async (
  prefix: string,
  { author, credit, description, files, name, links, source, tags }: CreateReferenceInput,
  access: GitHubAccess = githubAccessFromEnv,
) => {
  const { token } = access;

  if (token === undefined) {
    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: "Requests are temporarily unavailable. Try again later.",
    });
  }

  const attachments = await Promise.all(
    files.map(async (file) => await copyToGitHub(prefix, file, token)),
  );

  const issue = await createRequestIssue(
    { attachments, author, credit, description, name, links, source, tags },
    access,
  );

  if (files.length > 0) {
    await deletePrefix(prefix);
  }

  return issue;
};
