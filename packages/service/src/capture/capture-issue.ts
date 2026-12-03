import "server-only";
import { captureContentType } from "@repo/contract/capture/capture-schema";
import type { CreateCaptureInput } from "@repo/contract/capture/capture-schema";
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
    console.error("[capture-issue] upload unreadable", prefix, name, file.status);
    throw unavailable();
  }

  const posted = await postUserAttachment({
    body: await file.blob(),
    name,
    token,
    type: captureContentType(name) ?? "application/octet-stream",
  });

  if (posted.kind !== "uploaded") {
    console.error("[capture-issue] attachment failed", posted.kind, posted.cause);
    throw unavailable();
  }

  return posted.url;
};

/**
 * Files a visitor's or an admin's capture as a `request` issue: copies the files uploaded under
 * `prefix` into GitHub's attachment store, so the issue shows them inline, files the issue, then
 * deletes the uploads, since the issue is now the only record.
 */
export const fileCaptureIssue = async (
  prefix: string,
  { credit, description, files, name, references, source }: CreateCaptureInput,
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
    { attachments, credit, description, name, references, source },
    access,
  );

  await deletePrefix(prefix);

  return issue;
};
