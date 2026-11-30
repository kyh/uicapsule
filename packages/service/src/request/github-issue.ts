import "server-only";
import type { ComponentRequest } from "@repo/contract/request/request-schema";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { githubAccessFromEnv } from "./github-access.ts";
import type { GitHubAccess } from "./github-access.ts";

export const REQUESTS_REPO = "kyh/uicapsule";
const REQUEST_LABEL = "request";

const createdIssueSchema = z.object({ html_url: z.url(), number: z.number().int() });

// WARNING: every piece of visitor text goes through this; a raw "@" pages people and triggers the @claude workflow.
const neutralizeMentions = (text: string) => text.replaceAll("@", "＠");

const quote = (text: string) =>
  neutralizeMentions(text)
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

const formatCredit = ({ name, url }: ComponentRequest["credit"]) => {
  if (!name) {
    return "_anonymous_";
  }

  if (!url) {
    return neutralizeMentions(name);
  }

  return `[${neutralizeMentions(name)}](${neutralizeMentions(url)})`;
};

const backticksAround = (text: string, minimum: number) => {
  const longestRun = Math.max(0, ...Array.from(text.matchAll(/`+/gu), (match) => match[0].length));

  return "`".repeat(Math.max(minimum, longestRun + 1));
};

const formatCapture = ({ html, selector, url }: NonNullable<ComponentRequest["capture"]>) => {
  const lines = [`- Page: ${neutralizeMentions(url)}`];

  if (selector !== undefined && selector !== "") {
    const ticks = backticksAround(selector, 1);
    lines.push(`- Element: ${ticks} ${neutralizeMentions(selector)} ${ticks}`);
  }

  if (html !== undefined && html !== "") {
    const ticks = backticksAround(html, 3);
    lines.push(
      "",
      "<details><summary>Element HTML</summary>",
      "",
      `${ticks}html`,
      neutralizeMentions(html),
      ticks,
      "",
      "</details>",
    );
  }

  return ["### Captured from", "", ...lines, ""];
};

export const buildIssueBody = (request: ComponentRequest) => {
  const references =
    request.references.length > 0
      ? request.references.map((url) => `- ${neutralizeMentions(url)}`).join("\n")
      : "_none_";

  const attachments =
    request.attachments.length > 0
      ? request.attachments.map((url) => neutralizeMentions(url)).join("\n\n")
      : "_none_";

  const credit = formatCredit(request.credit);

  return [
    "### What it does",
    "",
    quote(request.description),
    "",
    "### References",
    "",
    references,
    "",
    "### Attachments",
    "",
    attachments,
    "",
    "### Credit",
    "",
    credit,
    "",
    ...(request.capture ? formatCapture(request.capture) : []),
    "---",
    request.capture
      ? "_Filed from the UICapsule browser extension._"
      : "_Filed from the request form on uicapsule.com._",
  ].join("\n");
};

export const createComponentRequestIssue = async (
  request: ComponentRequest,
  { send = fetch, token }: GitHubAccess = githubAccessFromEnv,
) => {
  if (token === undefined) {
    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: "Requests are temporarily unavailable. Try again later.",
    });
  }

  let response: Response;

  try {
    response = await send(`https://api.github.com/repos/${REQUESTS_REPO}/issues`, {
      body: JSON.stringify({
        body: buildIssueBody(request),
        labels: [REQUEST_LABEL],
        title: `Request: ${neutralizeMentions(request.name)}`,
      }),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      method: "POST",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("GitHub issue creation failed", error);
    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: "Unable to file the request. Try again later.",
    });
  }

  if (!response.ok) {
    console.error("GitHub issue creation failed", response.status, await response.text());
    throw new ORPCError("SERVICE_UNAVAILABLE", {
      message: "Unable to file the request. Try again later.",
    });
  }

  const parsed = createdIssueSchema.safeParse(await response.json());

  if (!parsed.success) {
    throw new ORPCError("INTERNAL_SERVER_ERROR", {
      message: "GitHub returned an unexpected response.",
    });
  }

  return parsed.data;
};
