import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { signIn } from "../app-session.ts";
import { appUrl, databaseUrl } from "../env.ts";
import { inOrder } from "../in-order.ts";
import { FLOWS } from "./flows.ts";
import type { Flow, FlowName } from "./flows.ts";
import { surfaces } from "./surfaces.ts";

const EVIDENCE_DIR = path.resolve(import.meta.dirname, "../../.evidence");

const BASE_URL = appUrl();

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

const USAGE = `pnpm prove --list            the feature map: every flow, its route and its files
pnpm prove <flow> [flow...]  drive those flows in Chromium, the extension's with it loaded
pnpm prove --all             drive every flow

Evidence lands in .evidence/<flow>/: before.png, after.png, a11y.txt, result.json.
Needs the dev server (pnpm dev:web) and a pushed local database (pnpm db:push).
SMOKE_URL or PORT names another local server.`;

const isFlowName = (name: string): name is FlowName => Object.hasOwn(FLOWS, name);

const printMap = () => {
  const rows = Object.entries(FLOWS).map(([name, flow]) =>
    [
      `${name} — ${flow.summary}`,
      `  on:    ${flow.surface}${flow.account === "none" ? "" : `, ${flow.account}`}`,
      `  route: ${flow.route}`,
      ...flow.files.map((file) => `  file:  ${file}`),
    ].join("\n"),
  );

  process.stdout.write(`${rows.join("\n\n")}\n`);
};

const refusalOfTarget = () => {
  if (!LOCAL_HOSTS.has(new URL(BASE_URL).hostname)) {
    return `${BASE_URL} is not this machine: flows make and delete accounts, so prove drives only a local server`;
  }

  if (databaseUrl()?.startsWith("file:") !== true) {
    return "TURSO_DATABASE_URL is not a local file: flows make and delete accounts, so prove writes only to one";
  }

  return null;
};

const cookiesOf = (header: string) =>
  header.split("; ").map((pair) => {
    const [name = "", ...rest] = pair.split("=");

    return { domain: new URL(BASE_URL).hostname, name, path: "/", value: rest.join("=") };
  });

const clientOfItsOwn = () => `198.18.${randomInt(256)}.${randomInt(1, 255)}`;

const deleteAccount = (email: string) => {
  const run = spawnSync("pnpm", ["--silent", "delete-account", email], { encoding: "utf-8" });

  if (run.status !== 0 && !run.stderr.includes(`No account for ${email}`)) {
    throw new Error(`could not delete ${email}: ${run.stderr.trim()}`);
  }
};

interface Outcome {
  readonly error: string | null;
  readonly seen: readonly string[];
  readonly url: string | null;
}

interface Run {
  readonly dir: string;
  readonly email: string;
  readonly flow: Flow;
  readonly note: (consoleError: string) => void;
  readonly opened: ReturnType<typeof surfaces>;
  readonly stamp: string;
}

const drive = async ({ dir, email, flow, note, opened, stamp }: Run) => {
  const clientIp = clientOfItsOwn();

  const cookies =
    flow.account === "signed-in"
      ? cookiesOf(await signIn({ baseUrl: BASE_URL, clientIp, email }))
      : [];

  const { close, page } = await opened.open(flow.surface, { clientIp, cookies });

  page.on("console", (message) => {
    if (message.type() === "error") {
      note(`${message.text()} (${message.location().url})`);
    }
  });
  page.on("pageerror", (error) => {
    note(error.message);
  });

  const settle = async () => {
    try {
      const seen = await flow.run({ baseUrl: BASE_URL, email, page, stamp });

      return { error: null, seen };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error), seen: [] };
    }
  };

  try {
    await page.goto(`${BASE_URL}${flow.route.replace(/\?.*$/u, "")}`);
    await page.screenshot({ caret: "initial", path: path.join(dir, "before.png") });

    const outcome = await settle();

    await page.screenshot({ caret: "initial", path: path.join(dir, "after.png") });
    await writeFile(path.join(dir, "a11y.txt"), await page.locator(":root").ariaSnapshot());

    return { ...outcome, url: page.url() } satisfies Outcome;
  } finally {
    await close();
  }
};

const driveAndCleanUp = async (run: Run) => {
  const attempt = async () => {
    try {
      return await drive(run);
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : String(error),
        seen: [],
        url: null,
      } satisfies Outcome;
    }
  };

  const outcome = await attempt();

  if (run.flow.account === "none") {
    return outcome;
  }

  try {
    deleteAccount(run.email);

    return outcome;
  } catch (error) {
    const left = error instanceof Error ? error.message : String(error);

    return {
      ...outcome,
      error: outcome.error === null ? left : `${outcome.error}; ${left}`,
    } satisfies Outcome;
  }
};

const proveOne = async (opened: Run["opened"], name: FlowName) => {
  const flow = FLOWS[name];
  const dir = path.join(EVIDENCE_DIR, name);
  const consoleErrors: string[] = [];
  const startedAt = performance.now();
  const stamp = Date.now().toString(36);

  await rm(dir, { force: true, recursive: true });
  await mkdir(dir, { recursive: true });

  const outcome = await driveAndCleanUp({
    dir,
    email: `prove-${stamp}@uicapsule.local`,
    flow,
    note: (consoleError) => {
      consoleErrors.push(consoleError);
    },
    opened,
    stamp,
  });

  const result = {
    ...outcome,
    consoleErrors,
    durationMs: Math.round(performance.now() - startedAt),
    flow: name,
    passed: outcome.error === null,
    surface: flow.surface,
  };

  await writeFile(path.join(dir, "result.json"), `${JSON.stringify(result, null, 2)}\n`);
  process.stdout.write(
    `${result.passed ? "✓" : "✗"} ${name} (${result.durationMs} ms) → .evidence/${name}/\n`,
  );

  if (outcome.error !== null) {
    process.stdout.write(`  ${outcome.error}\n`);
  }

  if (consoleErrors.length > 0) {
    process.stdout.write(`  console errors: ${consoleErrors.length} (see result.json)\n`);
  }

  return result.passed;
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

  const refusal = refusalOfTarget();

  if (refusal !== null) {
    process.stderr.write(`${refusal}\n`);

    return 2;
  }

  const opened = surfaces();

  try {
    const failed: string[] = [];

    await inOrder(names.filter(isFlowName), async (name) => {
      if (!(await proveOne(opened, name))) {
        failed.push(name);
      }
    });

    return failed.length === 0 ? 0 : 1;
  } finally {
    await opened.close();
  }
};

process.exitCode = await main();
