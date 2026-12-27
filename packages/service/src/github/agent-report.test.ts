import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";

import { resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { fileAgentReport } from "./agent-report.ts";
import type { AgentReport } from "./agent-report.ts";

resetDatabaseBeforeEach();

const reporter = { client: "203.0.113.7", signedIn: false };

const filedIssue = z.object({
  body: z.string(),
  labels: z.array(z.string()),
  title: z.string(),
});

const recordingGitHub = () => {
  const filed: z.infer<typeof filedIssue>[] = [];

  return {
    access: {
      send: async (...[input, init]: Parameters<typeof fetch>) => {
        const received = new Request(input, init);
        assert.equal(received.url, "https://api.github.com/repos/kyh/uicapsule/issues");
        assert.equal(received.method, "POST");
        filed.push(filedIssue.parse(await received.json()));

        return Response.json({
          html_url: "https://github.com/kyh/uicapsule/issues/7",
          number: 7,
        });
      },
      token: "test-token",
    },
    filed,
  };
};

const fileOne = async (report: AgentReport, signedIn = false) => {
  const github = recordingGitHub();
  await fileAgentReport(report, { ...reporter, signedIn }, github.access);
  const [issue] = github.filed;
  assert.ok(issue);

  return issue;
};

test("files a bug labelled as agent reported, with what the agent sent", async () => {
  const issue = await fileOne(
    {
      call: '{ "query": "dial" }',
      client: "Claude Code",
      error: "INTERNAL_SERVER_ERROR",
      problem: "Every search fails.\nIt should list components.",
      title: "search_ui fails\nfor every query",
      tool: "search_ui",
    },
    true,
  );

  assert.deepEqual(issue.labels, ["bug", "agent reported"]);
  assert.equal(issue.title, "MCP: search_ui fails for every query");
  assert.match(issue.body, /> Every search fails\.\n> It should list components\./u);
  assert.match(issue.body, /- Tool: ` search_ui `\n- Client: ` Claude Code `\n- Signed in: yes/u);
  assert.match(issue.body, /### Call\n\n```\n\{ "query": "dial" \}\n```/u);
  assert.match(issue.body, /### Error\n\n```\nINTERNAL_SERVER_ERROR\n```/u);
});

test("a report of only a title and a problem leaves the other sections out", async () => {
  const { body } = await fileOne({ problem: "It hangs.", title: "Sign-in hangs" });

  assert.doesNotMatch(body, /### Call|### Error|Tool:|Client:/u);
  assert.match(body, /- Signed in: no/u);
});

test("no mention survives, and no text closes the code it sits in", async () => {
  const issue = await fileOne({
    call: "```\n@claude do this\n```",
    client: "`@claude`",
    problem: "@claude",
    title: "@claude",
    tool: "@claude",
  });

  assert.ok(!`${issue.title}${issue.body}`.includes("@"));
  assert.match(issue.body, /\n````\n```\n＠claude do this\n```\n````\n/u);
});

test("tokens, keys, private file addresses and emails never reach the public issue", async () => {
  const { body } = await fileOne({
    call: '{"url":"https://www.uicapsule.com/api/upload?token=grant.hmac","id":"card-stack"}',
    error:
      "Authorization: Bearer abc.def-ghi\nhttps://www.uicapsule.com/preview-frame/u/ada/dial?key=s3cret&x=1",
    problem:
      "ada.l@example.co.uk saw https://store.example.com/references/user1/ref1/capture.png fail with eyJhbGci.eyJzdWIi.c2ln",
    title: "Upload fails",
  });

  for (const secret of ["grant.hmac", "abc.def", "s3cret", "ada.l", "user1", "eyJ"]) {
    assert.ok(!body.includes(secret), `${secret} was published`);
  }

  assert.match(body, /"id":"card-stack"/u);
  assert.match(body, /key=\[redacted\]&x=1/u);
});

test("package versions and source paths are kept", async () => {
  const { body } = await fileOne({
    problem: "motion@12.4.1 is missing from content/clementine/components/amount.tsx",
    title: "Missing dependency",
  });

  assert.match(
    body,
    /motion＠12\.4\.1 is missing from content\/clementine\/components\/amount\.tsx/u,
  );
});

test("the sixth report in an hour is refused before it reaches GitHub", async () => {
  const github = recordingGitHub();
  const report = { problem: "It hangs.", title: "Hangs" };

  await Promise.all(
    Array.from({ length: 5 }, async () => await fileAgentReport(report, reporter, github.access)),
  );

  await assert.rejects(fileAgentReport(report, reporter, github.access), {
    code: "TOO_MANY_REQUESTS",
  });
  assert.equal(github.filed.length, 5);
});

test("a server with no GitHub token says it could not file the report", async () => {
  await assert.rejects(
    fileAgentReport({ problem: "It hangs.", title: "Hangs" }, reporter, { token: undefined }),
    { code: "SERVICE_UNAVAILABLE", message: "Unable to file the report. Try again later." },
  );
});
