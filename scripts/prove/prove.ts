import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { appUrl } from "../env.ts";
import { FLOWS } from "./flows.ts";
import type { Flow, FlowName } from "./flows.ts";
import { surfaces } from "./surfaces.ts";

const EVIDENCE_DIR = path.resolve(import.meta.dirname, "../../.evidence");

const BASE_URL = appUrl().replace(/\/$/u, "");

const USAGE = `pnpm prove --list           the feature map: every flow, its route and its files
pnpm prove <flow> [flow...]  drive those flows: the site, or the extension on it
pnpm prove --all             drive every flow

Evidence lands in .evidence/<flow>/: before.png, after.png, a11y.txt, result.json.
Needs the dev server (pnpm dev:web) with BETTER_AUTH_URL at its origin, and a pushed schema
(pnpm db:push). Extension flows build the extension first. It writes: never aim it at production.`;

const isFlowName = (name: string): name is FlowName => Object.hasOwn(FLOWS, name);

const printMap = () => {
  const rows = Object.entries(FLOWS).map(([name, flow]) =>
    [
      `${name} — ${flow.summary}`,
      `  on:    ${flow.surface}`,
      `  route: ${flow.route}`,
      ...flow.files.map((file) => `  file:  ${file}`),
    ].join("\n"),
  );

  process.stdout.write(`${rows.join("\n\n")}\n`);
};

interface Result {
  readonly consoleErrors: readonly string[];
  readonly durationMs: number;
  readonly error: string | null;
  readonly flow: FlowName;
  readonly passed: boolean;
  readonly seen: readonly string[];
  readonly surface: Flow["surface"];
  readonly url: string | null;
}

type Surfaces = ReturnType<typeof surfaces>;

const rateLimitAddressOfFlow = (index: number) => `198.51.100.${(index % 254) + 1}`;

const proveOne = async (opened: Surfaces, name: FlowName, flow: Flow, clientIp: string) => {
  const dir = path.join(EVIDENCE_DIR, name);
  const consoleErrors: string[] = [];
  const startedAt = performance.now();

  await rm(dir, { force: true, recursive: true });
  await mkdir(dir, { recursive: true });

  const record = async (result: Result) => {
    await writeFile(path.join(dir, "result.json"), `${JSON.stringify(result, null, 2)}\n`);

    return result;
  };

  const opening = async () => {
    try {
      return { error: null, surface: await opened.open(flow.surface, clientIp) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error), surface: null };
    }
  };

  const { error: openError, surface } = await opening();

  if (surface === null) {
    return await record({
      consoleErrors,
      durationMs: Math.round(performance.now() - startedAt),
      error: `could not open the ${flow.surface} surface: ${openError}`,
      flow: name,
      passed: false,
      seen: [],
      surface: flow.surface,
      url: null,
    });
  }

  const { page } = surface;

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  const settle = async () => {
    try {
      await page.goto(`${BASE_URL}${flow.route}`);
      await page.screenshot({ caret: "initial", path: path.join(dir, "before.png") });

      const seen = await flow.run({
        baseUrl: BASE_URL,
        openOverlay: surface.openOverlay,
        page,
        stamp: Date.now().toString(36),
      });

      return { error: null, seen };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error), seen: [] };
    }
  };

  const outcome = await settle();

  await page.screenshot({ caret: "initial", path: path.join(dir, "after.png") });
  await writeFile(path.join(dir, "a11y.txt"), await page.locator("body").ariaSnapshot());

  const result = await record({
    consoleErrors,
    durationMs: Math.round(performance.now() - startedAt),
    error: outcome.error,
    flow: name,
    passed: outcome.error === null,
    seen: outcome.seen,
    surface: flow.surface,
    url: page.url(),
  });

  await surface.close();

  return result;
};

const proveAll = async (
  opened: Surfaces,
  names: readonly FlowName[],
  done: readonly Result[] = [],
) => {
  const [name, ...rest] = names;

  if (name === undefined) {
    return done;
  }

  const result = await proveOne(opened, name, FLOWS[name], rateLimitAddressOfFlow(done.length));
  const mark = result.passed ? "✓" : "✗";

  process.stdout.write(`${mark} ${name} (${result.durationMs} ms) → .evidence/${name}/\n`);

  if (!result.passed) {
    process.stdout.write(`  ${String(result.error)}\n`);
  }

  if (result.consoleErrors.length > 0) {
    process.stdout.write(`  console errors: ${result.consoleErrors.length} (see result.json)\n`);
  }

  return await proveAll(opened, rest, [...done, result]);
};

const main = async () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { all: { type: "boolean" }, help: { type: "boolean" }, list: { type: "boolean" } },
  });

  if (values.list === true) {
    printMap();

    return 0;
  }

  const names = values.all === true ? Object.keys(FLOWS) : positionals;
  const unknown = names.filter((name) => !isFlowName(name));

  if (values.help === true || names.length === 0 || unknown.length > 0) {
    const problem = unknown.length > 0 ? `unknown flow: ${unknown.join(", ")}\n\n` : "";

    process.stderr.write(`${problem}${USAGE}\n`);

    return values.help === true ? 0 : 2;
  }

  const opened = surfaces();

  try {
    const results = await proveAll(opened, names.filter(isFlowName));

    return results.every((result) => result.passed) ? 0 : 1;
  } finally {
    await opened.close();
  }
};

process.exitCode = await main();
