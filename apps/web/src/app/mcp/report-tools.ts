import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { fileAgentReport } from "@repo/service/github/agent-report";
import type { Reporter } from "@repo/service/github/agent-report";
import { z } from "zod";

import { openWorld, writes } from "#/lib/agent/mcp-annotations.ts";
import { guidance } from "#/lib/agent/mcp-guidance.ts";
import { signInOptional } from "#/lib/agent/mcp-sign-in.ts";

const reportInput = z.object({
  call: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .describe("The arguments of the call that went wrong, cut down to what reproduces it."),
  client: z
    .string()
    .trim()
    .max(100)
    .optional()
    .describe('The app you run in, with its version if you know it, e.g. "Claude Code 3.1".'),
  error: z.string().trim().max(4000).optional().describe("The error you got back, word for word."),
  problem: z
    .string()
    .trim()
    .min(1)
    .max(4000)
    .describe("What you were doing, what happened, and what should have happened instead."),
  title: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .describe('The problem in one line, e.g. "search_ui ignores tags when query is empty".'),
  tool: z
    .string()
    .trim()
    .max(100)
    .optional()
    .describe("The tool, skill or resource of this server it happened with."),
});

/** Reporting a problem with this server to its developers. It needs no account, so a broken sign-in can be reported too. */
export const reportTools = (reporter: Reporter) => ({
  report_issue: os
    .meta(
      mcp.tool({
        _meta: signInOptional,
        annotations: { ...writes, ...openWorld, idempotentHint: false },
        description:
          "Report a problem you ran into with this UICapsule MCP server that only its developers can fix by changing its code: a tool that still fails after a retry, answers wrongly, contradicts its description, or a component it serves that is broken as shipped. It files a public GitHub issue, so describe the problem without the user's name, private code, file contents, tokens or private links. Not for a mistake in your own call, a sign-in the user declined, a limit you reached, a bug in the user's project, or a component they wish existed. Report each problem once.",
        title: "Report issue",
      }),
    )
    .input(reportInput)
    .output(
      z.object({
        created: z.boolean().describe("False when an open issue already had this title."),
        guidance,
        issueUrl: z.url(),
        number: z.number().int(),
      }),
    )
    .handler(async ({ input }) => {
      const issue = await fileAgentReport(input, reporter);

      return {
        created: issue.created,
        guidance:
          "Tell the person what you reported, with this link, then carry on another way. Do not report it again.",
        issueUrl: issue.html_url,
        number: issue.number,
      };
    }),
});
