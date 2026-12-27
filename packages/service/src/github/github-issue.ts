import "server-only";
import type { RequestIssue } from "@repo/contract/reference/reference-contract";
import type { ReferenceFields } from "@repo/contract/reference/reference-schema";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { githubAccessFromEnv } from "./github-access.ts";
import type { GitHubAccess } from "./github-access.ts";

const REQUESTS_REPO = "kyh/uicapsule";
const REQUEST_LABEL = "request";

/** What a visitor's request issue holds: what they wrote, and its files already in GitHub's attachment store. */
export type IssueRequest = ReferenceFields & { attachments: string[] };

const READY_LABEL = "ready";
const BUILDING_LABEL = "building";

/** What GitHub answers for an issue just filed. */
export const createdIssueSchema = z.object({ html_url: z.url(), number: z.number().int() });

const issueSchema = z.object({
  body: z.string().nullable(),
  created_at: z.iso.datetime(),
  html_url: z.url(),
  labels: z.array(z.object({ name: z.string() })),
  number: z.number().int(),
  pull_request: z.unknown().optional(),
  state: z.string(),
  title: z.string(),
});

const githubHeaders = (token: string) => ({
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
  "X-GitHub-Api-Version": "2022-11-28",
});

interface GitHubCall<T> {
  readonly access: GitHubAccess;
  readonly failure: string;
  readonly init?: Omit<RequestInit, "headers" | "signal">;
  readonly path: string;
  readonly schema: z.ZodType<T>;
}

/** Calls the repo's GitHub API; `failure` is what the caller reads when it can't be reached or refuses. */
export const callGitHub = async <T>({
  access: { send = fetch, token },
  failure,
  init,
  path,
  schema,
}: GitHubCall<T>) => {
  if (token === undefined) {
    throw new ORPCError("SERVICE_UNAVAILABLE", { message: failure });
  }

  let response: Response;

  try {
    response = await send(`https://api.github.com/repos/${REQUESTS_REPO}${path}`, {
      ...init,
      headers: githubHeaders(token),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("GitHub call failed", path, error);
    throw new ORPCError("SERVICE_UNAVAILABLE", { message: failure });
  }

  if (!response.ok) {
    console.error("GitHub call failed", path, response.status, await response.text());
    throw new ORPCError("SERVICE_UNAVAILABLE", { message: failure });
  }

  const parsed = schema.safeParse(await response.json());

  if (!parsed.success) {
    throw new ORPCError("INTERNAL_SERVER_ERROR", {
      message: "GitHub returned an unexpected response.",
    });
  }

  return parsed.data;
};

// WARNING: every piece of outside text goes through this; a raw "@" pages people and triggers the @claude workflow.
export const neutralizeMentions = (text: string) => text.replaceAll("@", "＠");

/** Text as a Markdown block quote, its mentions neutralized. */
export const quote = (text: string) =>
  neutralizeMentions(text)
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

const formatCredit = (credit: IssueRequest["credit"]) => {
  const name = credit?.name ?? "";
  const url = credit?.url ?? "";

  if (!name) {
    return "_anonymous_";
  }

  if (!url) {
    return neutralizeMentions(name);
  }

  return `[${neutralizeMentions(name)}](${neutralizeMentions(url)})`;
};

/** A run of backticks longer than any in `text`, so `text` cannot close the code it sits in. */
export const backticksAround = (text: string, minimum: number) => {
  const longestRun = Math.max(0, ...Array.from(text.matchAll(/`+/gu), (match) => match[0].length));

  return "`".repeat(Math.max(minimum, longestRun + 1));
};

const formatAuthor = (author: IssueRequest["author"]) => {
  if (!author) {
    return [];
  }

  const name = neutralizeMentions(author.name || author.url);
  const line = author.url ? `[${name}](${neutralizeMentions(author.url)})` : name;

  return ["### Made by", "", line, ""];
};

const formatSource = ({ html, selector, spec, url }: NonNullable<IssueRequest["source"]>) => {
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

  if (spec !== undefined) {
    const json = JSON.stringify(spec);
    const ticks = backticksAround(json, 3);
    lines.push(
      "",
      "<details><summary>Element spec (computed styles, state rules, keyframes)</summary>",
      "",
      `${ticks}json`,
      neutralizeMentions(json),
      ticks,
      "",
      "</details>",
    );
  }

  return ["### Captured from", "", ...lines, ""];
};

export const buildIssueBody = (request: IssueRequest) => {
  const links =
    request.links.length > 0
      ? request.links.map((url) => `- ${neutralizeMentions(url)}`).join("\n")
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
    "### Links",
    "",
    links,
    "",
    "### Attachments",
    "",
    attachments,
    "",
    ...formatAuthor(request.author),
    ...(request.tags.length > 0
      ? ["### Tags", "", request.tags.map((tag) => `\`${tag}\``).join(" "), ""]
      : []),
    "### Credit",
    "",
    credit,
    "",
    ...(request.source ? formatSource(request.source) : []),
    "---",
    request.source
      ? "_Filed from the UICapsule browser extension._"
      : "_Filed from the request form on uicapsule.com._",
  ].join("\n");
};

/** Files a `request` issue on the repo: the UICapsule agent builds it into a pull request once it is labelled `ready`. */
export const createRequestIssue = async (
  request: IssueRequest,
  access: GitHubAccess = githubAccessFromEnv,
) =>
  await callGitHub({
    access,
    failure: "Unable to file the request. Try again later.",
    init: {
      body: JSON.stringify({
        body: buildIssueBody(request),
        labels: [REQUEST_LABEL],
        title: `Request: ${neutralizeMentions(request.name)}`,
      }),
      method: "POST",
    },
    path: "/issues",
    schema: createdIssueSchema,
  });

const issueSections = (body: string) =>
  new Map(
    body
      .split(/^### /mu)
      .slice(1)
      .map((chunk) => {
        const [heading = "", ...rest] = chunk.split("\n");

        return [heading.trim(), rest.join("\n").trim()] as const;
      }),
  );

/** Reads back what {@link buildIssueBody} wrote: the note, the page it came from, and the first file. */
export const parseIssueBody = (body: string) => {
  const sections = issueSections(body);

  const description = (sections.get("What it does") ?? "")
    .split("\n")
    .map((line) => line.replace(/^> ?/u, ""))
    .join("\n");

  const pageUrl =
    /^- Page: (?<url>\S+)/mu.exec(sections.get("Captured from") ?? "")?.groups?.url ?? null;

  const preview = /^https:\/\/\S+/mu.exec(sections.get("Attachments") ?? "")?.[0] ?? null;

  return { description, pageUrl, preview };
};

const issueStatus = (labels: ReadonlySet<string>) => {
  if (labels.has(BUILDING_LABEL)) {
    return "building";
  }

  return labels.has(READY_LABEL) ? "ready" : "requested";
};

const labelNames = (issue: z.infer<typeof issueSchema>) =>
  new Set(issue.labels.map((label) => label.name));

const isOpenRequest = (issue: z.infer<typeof issueSchema>) =>
  issue.pull_request === undefined &&
  issue.state === "open" &&
  labelNames(issue).has(REQUEST_LABEL);

/** The repo's open `request` issues, newest first: visitors' requests and any filed by hand. */
export const listRequestIssues = async (access: GitHubAccess = githubAccessFromEnv) => {
  const query = new URLSearchParams({
    direction: "desc",
    labels: REQUEST_LABEL,
    per_page: "100",
    sort: "created",
    state: "open",
  });

  const issues = await callGitHub({
    access,
    failure: "Requests are temporarily unavailable. Try again later.",
    path: `/issues?${query.toString()}`,
    schema: z.array(issueSchema),
  });

  return issues.filter(isOpenRequest).map<RequestIssue>((issue) => {
    const labels = labelNames(issue);

    return {
      ...parseIssueBody(issue.body ?? ""),
      createdAt: new Date(issue.created_at),
      issueUrl: issue.html_url,
      name: issue.title.replace(/^Request: /u, ""),
      number: issue.number,
      status: issueStatus(labels),
    };
  });
};

const findOpenRequest = async (number: number, access: GitHubAccess) => {
  const issue = await callGitHub({
    access,
    failure: "Unable to read the request. Try again later.",
    path: `/issues/${number}`,
    schema: issueSchema,
  });

  if (!isOpenRequest(issue)) {
    throw new ORPCError("NOT_FOUND", { message: `#${number} is not an open request.` });
  }

  return issue;
};

/**
 * Labels an open `request` issue `ready`, which starts the UICapsule agent's build. The builder
 * only acts on labels the repo owner applies, so this works because the token is the owner's.
 */
export const markRequestReady = async (
  number: number,
  access: GitHubAccess = githubAccessFromEnv,
) => {
  const issue = await findOpenRequest(number, access);

  if (issueStatus(labelNames(issue)) !== "requested") {
    return;
  }

  await callGitHub({
    access,
    failure: "Unable to label the request. Try again later.",
    init: { body: JSON.stringify({ labels: [READY_LABEL] }), method: "POST" },
    path: `/issues/${number}/labels`,
    schema: z.array(z.object({ name: z.string() })),
  });
};

/**
 * Comments "Closed by admin" on an open `request` issue and closes it as not planned, which takes it off the list; reopening it on
 * GitHub brings it back. One the agent is building is refused, since its session is still running.
 */
export const archiveRequest = async (
  number: number,
  access: GitHubAccess = githubAccessFromEnv,
) => {
  const issue = await findOpenRequest(number, access);

  if (issueStatus(labelNames(issue)) === "building") {
    throw new ORPCError("CONFLICT", {
      message: `#${number} is building. Let it finish or stop it on GitHub first.`,
    });
  }

  await callGitHub({
    access,
    failure: "Unable to archive the request. Try again later.",
    init: { body: JSON.stringify({ body: "Closed by admin" }), method: "POST" },
    path: `/issues/${number}/comments`,
    schema: z.object({ id: z.number().int() }),
  });

  await callGitHub({
    access,
    failure: "Unable to archive the request. Try again later.",
    init: {
      body: JSON.stringify({ state: "closed", state_reason: "not_planned" }),
      method: "PATCH",
    },
    path: `/issues/${number}`,
    schema: issueSchema,
  });
};
