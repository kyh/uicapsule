import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";

import { ideaFieldsSchema } from "@repo/contract/idea/idea-schema";

import {
  buildIssueBody,
  createRequestIssue,
  archiveRequest,
  listRequestIssues,
  markRequestReady,
  parseIssueBody,
} from "./github-issue.ts";
import type { IssueFiler } from "@repo/contract/idea/idea-contract";

const requestOf = (
  input: z.input<typeof ideaFieldsSchema>,
  attachments: string[] = [],
  filedBy: IssueFiler = "visitor",
) => ({
  ...ideaFieldsSchema.parse(input),
  attachments,
  filedBy,
});

const request = requestOf(
  {
    credit: { name: "Ada", url: "https://github.com/ada" },
    description: "A camera shutter that ripples on press.\nSecond line @claude",
    name: "Shutter button @claude",
    references: ["https://x.com/someone/status/1"],
  },
  [
    "https://github.com/user-attachments/assets/aaa-111",
    "https://github.com/user-attachments/assets/bbb-222",
  ],
);

test("files a labelled issue with mentions neutralized", async () => {
  let received: Request | undefined;

  const issue = await createRequestIssue(request, {
    send: async (input, init) => {
      received = new Request(input, init);

      return await Promise.resolve(
        Response.json({ html_url: "https://github.com/kyh/uicapsule/issues/7", number: 7 }),
      );
    },
    token: "test-token",
  });

  assert.deepEqual(issue, { html_url: "https://github.com/kyh/uicapsule/issues/7", number: 7 });
  assert.ok(received);
  assert.equal(received.url, "https://api.github.com/repos/kyh/uicapsule/issues");
  assert.equal(received.method, "POST");
  assert.equal(received.headers.get("authorization"), "Bearer test-token");
  const payload: unknown = await received.json();
  assert.deepEqual(payload, {
    body: buildIssueBody(request),
    labels: ["request"],
    title: "Request: Shutter button ＠claude",
  });
  assert.ok(!buildIssueBody(request).includes("@"));
  assert.match(buildIssueBody(request), /> A camera shutter[\s\S]*> Second line/u);
  assert.match(buildIssueBody(request), /\[Ada\]\(https:\/\/github\.com\/ada\)/u);
  assert.match(
    buildIssueBody(request),
    /### Attachments\n\nhttps:\/\/github\.com\/user-attachments\/assets\/aaa-111\n\nhttps:\/\/github\.com\/user-attachments\/assets\/bbb-222\n/u,
  );
});

test("credit falls back to anonymous and references to none", () => {
  const body = buildIssueBody(
    requestOf({
      credit: { name: "", url: "" },
      description: "A latch that snaps shut with a visible overshoot.",
      name: "Latch",
      references: [],
    }),
  );

  assert.match(body, /_anonymous_/u);
  assert.equal(body.match(/_none_/gu)?.length, 2);
});

const unavailable = { code: "SERVICE_UNAVAILABLE" };

test("reports missing token, provider failure, and network failure as unavailable", async () => {
  await assert.rejects(
    createRequestIssue(request, {
      send: async () => await Promise.resolve(Response.json({})),
      token: undefined,
    }),
    unavailable,
  );

  await assert.rejects(
    createRequestIssue(request, {
      send: async () => await Promise.resolve(new Response("nope", { status: 401 })),
      token: "test-token",
    }),
    unavailable,
  );
  await assert.rejects(
    createRequestIssue(request, {
      send: async () => await Promise.reject(new Error("offline")),
      token: "test-token",
    }),
    unavailable,
  );
});

test("an extension capture adds the page, the element, and its HTML in a fence it cannot close", () => {
  const body = buildIssueBody(
    requestOf({
      source: {
        html: '<pre>```js\nconsole.log("@claude")\n```</pre>',
        selector: "main > div.hero:nth-of-type(2)",
        url: "https://example.com/landing",
      },
      description: "A hero that folds open like a pop-up book page.",
      name: "Pop-up hero",
      references: [],
    }),
  );

  assert.match(body, /### Captured from\n\n- Page: https:\/\/example\.com\/landing\n/u);
  assert.match(body, /- Element: ` main > div\.hero:nth-of-type\(2\) `\n/u);
  assert.match(body, /\n````html\n<pre>```js\n[\s\S]*\n```<\/pre>\n````\n/u);
  assert.ok(!body.includes("@"));
  assert.match(body, /_Filed from the UICapsule browser extension\._$/u);
});

test("a request without a capture keeps the form footer and no capture section", () => {
  const body = buildIssueBody(request);

  assert.ok(!body.includes("### Captured from"));
  assert.match(body, /_Filed from the request form on uicapsule\.com\._$/u);
});

test("an admin's request carries the admin label", async () => {
  let labels: unknown;
  const labelsSchema = z.object({ labels: z.array(z.string()) });

  await createRequestIssue(
    { ...request, filedBy: "admin" },
    {
      send: async (input, init) => {
        ({ labels } = labelsSchema.parse(await new Request(input, init).json()));

        return Response.json({ html_url: "https://github.com/kyh/uicapsule/issues/8", number: 8 });
      },
      token: "test-token",
    },
  );

  assert.deepEqual(labels, ["request", "admin"]);
});

test("reads back the note, page, and first file a body was built with", () => {
  const body = buildIssueBody(
    requestOf(
      {
        description: "Icons swell toward the cursor.\nThen settle.",
        name: "Dock",
        references: [],
        source: { url: "https://example.com/dock" },
      },
      ["https://github.com/user-attachments/assets/aaa-111"],
    ),
  );

  assert.deepEqual(parseIssueBody(body), {
    description: "Icons swell toward the cursor.\nThen settle.",
    pageUrl: "https://example.com/dock",
    preview: "https://github.com/user-attachments/assets/aaa-111",
  });
  assert.deepEqual(parseIssueBody(buildIssueBody(request)).pageUrl, null);
});

const listedIssue = (number: number, labels: string[], extra = {}) => ({
  body: buildIssueBody(request),
  created_at: "2026-12-01T00:00:00Z",
  html_url: `https://github.com/kyh/uicapsule/issues/${number}`,
  labels: labels.map((name) => ({ name })),
  number,
  state: "open",
  title: "Request: Shutter",
  ...extra,
});

test("lists open request issues with who filed them and how far along they are, skipping pull requests", async () => {
  let received: Request | undefined;

  const issues = await listRequestIssues({
    send: async (input, init) => {
      received = new Request(input, init);

      return await Promise.resolve(
        Response.json([
          listedIssue(3, ["request", "admin", "ready"]),
          listedIssue(2, ["request", "building"]),
          listedIssue(1, ["request"], { pull_request: {} }),
        ]),
      );
    },
    token: "test-token",
  });

  assert.ok(received);
  const url = new URL(received.url);
  assert.equal(url.searchParams.get("labels"), "request");
  assert.equal(url.searchParams.get("state"), "open");
  assert.deepEqual(
    issues.map(({ filedBy, name, number, status }) => ({ filedBy, name, number, status })),
    [
      { filedBy: "admin", name: "Shutter", number: 3, status: "ready" },
      { filedBy: "visitor", name: "Shutter", number: 2, status: "building" },
    ],
  );
  await assert.rejects(listRequestIssues({ token: undefined }), unavailable);
});

const recordingGitHub = (issue: ReturnType<typeof listedIssue>) => {
  const calls: { body: unknown; method: string; url: string }[] = [];

  return {
    access: {
      send: async (...[input, init]: Parameters<typeof fetch>) => {
        const received = new Request(input, init);
        const body: unknown = received.method === "GET" ? null : await received.json();
        calls.push({ body, method: received.method, url: received.url });

        if (received.method === "POST") {
          return Response.json(
            received.url.endsWith("/comments") ? { id: 1 } : [{ name: "ready" }],
          );
        }

        return Response.json(received.method === "PATCH" ? { ...issue, state: "closed" } : issue);
      },
      token: "test-token",
    },
    calls,
  };
};

test("marking a request ready adds the ready label", async () => {
  const github = recordingGitHub(listedIssue(5, ["request"]));

  await markRequestReady(5, github.access);

  assert.deepEqual(github.calls.at(-1), {
    body: { labels: ["ready"] },
    method: "POST",
    url: "https://api.github.com/repos/kyh/uicapsule/issues/5/labels",
  });
});

test("marking ready leaves a ready or building request alone", async () => {
  const ready = recordingGitHub(listedIssue(6, ["request", "ready"]));
  const building = recordingGitHub(listedIssue(7, ["request", "building"]));

  await markRequestReady(6, ready.access);
  await markRequestReady(7, building.access);

  assert.equal(ready.calls.length, 1);
  assert.equal(building.calls.length, 1);
});

test("marking ready refuses anything but an open request issue", async () => {
  const notFound = { code: "NOT_FOUND" };

  await assert.rejects(
    markRequestReady(8, recordingGitHub(listedIssue(8, ["bug"])).access),
    notFound,
  );
  await assert.rejects(
    markRequestReady(9, recordingGitHub(listedIssue(9, ["request"], { state: "closed" })).access),
    notFound,
  );
  await assert.rejects(
    markRequestReady(
      10,
      recordingGitHub(listedIssue(10, ["request"], { pull_request: {} })).access,
    ),
    notFound,
  );
});

test("archiving comments, then closes a request as not planned", async () => {
  const github = recordingGitHub(listedIssue(11, ["request", "ready"]));

  await archiveRequest(11, github.access);

  assert.deepEqual(github.calls.at(-2), {
    body: { body: "Closed by admin" },
    method: "POST",
    url: "https://api.github.com/repos/kyh/uicapsule/issues/11/comments",
  });
  assert.deepEqual(github.calls.at(-1), {
    body: { state: "closed", state_reason: "not_planned" },
    method: "PATCH",
    url: "https://api.github.com/repos/kyh/uicapsule/issues/11",
  });
});

test("archiving refuses a building request and anything but an open request", async () => {
  const building = recordingGitHub(listedIssue(12, ["request", "building"]));

  await assert.rejects(archiveRequest(12, building.access), { code: "CONFLICT" });
  assert.equal(building.calls.length, 1);
  await assert.rejects(archiveRequest(13, recordingGitHub(listedIssue(13, ["bug"])).access), {
    code: "NOT_FOUND",
  });
});
