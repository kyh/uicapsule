import { spawnSync } from "node:child_process";
import { styleText } from "node:util";
import { z } from "zod";

const MCPJAM = "@mcpjam/cli@6.5.0";

const PROTOCOL_VERSIONS = ["2026-07-28", "2025-11-25"];

const BASE_URL = (
  process.env.SMOKE_URL ?? `http://localhost:${process.env.PORT ?? "3000"}`
).replace(/\/$/u, "");

const checkCase = z.object({
  error: z
    .union([z.string(), z.object({ message: z.string() }).transform(({ message }) => message)])
    .optional(),
  id: z.string(),
  status: z.string(),
});

const suiteReport = z.object({
  groups: z.array(z.object({ cases: z.array(checkCase), summary: z.string() })),
  incompleteReason: z.string().optional(),
  outcome: z.string(),
});

const runReport = z.object({
  outcome: z.string(),
  reports: z.record(z.string(), suiteReport),
  score: z.object({ score: z.number() }),
});

const parseReport = (stdout: string) => {
  try {
    return runReport.safeParse(JSON.parse(stdout));
  } catch {
    return runReport.safeParse(null);
  }
};

const runConformance = (protocolVersion: string) => {
  const run = spawnSync(
    "pnpm",
    [
      "--silent",
      "dlx",
      MCPJAM,
      "--no-telemetry",
      "--quiet",
      "--format",
      "json",
      "conformance",
      "run",
      "--url",
      `${BASE_URL}/mcp`,
      "--protocol-version",
      protocolVersion,
    ],
    { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 },
  );

  const parsed = parseReport(run.stdout);

  if (!parsed.success) {
    console.error(run.stderr);
    console.error(run.stdout.slice(0, 2000));
    throw new Error(`MCPJam exited ${String(run.status)} on ${protocolVersion} without a report`);
  }

  return parsed.data;
};

const printReport = (report: z.infer<typeof runReport>) => {
  for (const [suite, { groups, incompleteReason, outcome }] of Object.entries(report.reports)) {
    const mark = outcome === "passed" ? styleText("green", "✓") : styleText("red", "✗");

    console.log(`    ${mark} ${suite}: ${groups.map(({ summary }) => summary).join("; ")}`);

    for (const { error, id } of groups
      .flatMap(({ cases }) => cases)
      .filter(({ status }) => status === "failed")) {
      console.log(`        ${styleText("red", id)}: ${error ?? ""}`);
    }

    if (incompleteReason !== undefined) {
      console.log(`        ${styleText("yellow", "incomplete")}: ${incompleteReason}`);
    }
  }
};

const main = () => {
  console.log(`\n  MCP conformance (${MCPJAM}) → ${BASE_URL}/mcp\n`);

  const failed = PROTOCOL_VERSIONS.filter((protocolVersion) => {
    const report = runConformance(protocolVersion);

    console.log(`  ${protocolVersion}: ${report.outcome}, ${report.score.score}/100`);
    printReport(report);

    return report.outcome !== "passed";
  });

  if (failed.length > 0) {
    console.error(`\n  ${styleText("red", `✗ MCP conformance failed on ${failed.join(", ")}`)}\n`);
    process.exit(1);
  }

  console.log(`\n  ${styleText("green", "MCP conformance passed.")}\n`);
};

main();
