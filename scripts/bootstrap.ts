import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { defineCommand, runMain } from "citty";
import { consola } from "consola";

const repoRoot = path.resolve(import.meta.dirname, "..");
const envPath = path.join(repoRoot, ".env");
const LOCAL_DATABASE_URL = "file:../../packages/db/local.db";

const commandExists = (command: string) => {
  try {
    execSync(`command -v ${command}`, { stdio: "ignore" });

    return true;
  } catch {
    return false;
  }
};

const readEnvValue = (name: string) => {
  const line = fs
    .readFileSync(envPath, "utf-8")
    .split("\n")
    .find((row) => row.startsWith(`${name}=`));

  return line?.slice(name.length + 1).replaceAll(/^"|"$/gu, "") ?? "";
};

const databaseUrl = () => {
  if (process.env.TURSO_DATABASE_URL !== undefined && process.env.TURSO_DATABASE_URL !== "") {
    return process.env.TURSO_DATABASE_URL;
  }

  return fs.existsSync(envPath) ? readEnvValue("TURSO_DATABASE_URL") : LOCAL_DATABASE_URL;
};

const ensureLocalDatabase = () => {
  const url = databaseUrl();

  if (!url.startsWith("file:")) {
    throw new Error(
      `TURSO_DATABASE_URL is ${url}, not a local file. Bootstrap only sets up a local ` +
        `database; point .env at ${LOCAL_DATABASE_URL}, or run pnpm db:migrate yourself if you mean it.`,
    );
  }

  consola.success(`local database: ${url}`);
};

const checkAgentTooling = () => {
  if (commandExists("agent-browser")) {
    consola.success("agent-browser found");

    return;
  }

  consola.info(
    "agent-browser not found (optional): npm i -g agent-browser && agent-browser install",
  );
};

const main = defineCommand({
  args: {
    "dry-run": {
      default: false,
      description: "Print the steps without running them.",
      type: "boolean",
    },
    yes: {
      default: false,
      description: "Never prompt (also the default without a TTY).",
      type: "boolean",
    },
  },
  meta: {
    description:
      "Set up local development: .env and the schema pushed to a local SQLite file. Idempotent.",
    name: "bootstrap",
  },
  run: ({ args }) => {
    const dryRun = args["dry-run"];
    const interactive = process.stdin.isTTY && !args.yes;

    const exec = (command: string) => {
      if (dryRun) {
        consola.info(`[dry-run] ${command}`);

        return;
      }

      execSync(command, {
        cwd: repoRoot,
        stdio: [interactive ? "inherit" : "ignore", "inherit", "inherit"],
      });
    };

    const createEnv = () => {
      if (fs.existsSync(envPath)) {
        consola.success(".env already exists, keeping it");

        return;
      }

      if (dryRun) {
        consola.info("[dry-run] cp .env.example .env");

        return;
      }

      const secret = `BETTER_AUTH_SECRET="${randomBytes(32).toString("base64")}"`;

      const example = fs
        .readFileSync(path.join(repoRoot, ".env.example"), "utf-8")
        .replace(/^BETTER_AUTH_SECRET=.*$/mu, secret);

      fs.writeFileSync(envPath, example);
      consola.success(".env created from .env.example, with a fresh BETTER_AUTH_SECRET");
    };

    try {
      createEnv();
      ensureLocalDatabase();
      exec("pnpm db:migrate");
      consola.success("migrations applied");
      checkAgentTooling();
      consola.ready("pnpm dev:web → http://localhost:3000");
    } catch (error) {
      consola.error(`Bootstrap failed: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    }
  },
});

void runMain(main);
