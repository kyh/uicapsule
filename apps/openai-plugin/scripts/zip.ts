import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { z } from "zod";

import * as env from "./env.ts";

const PLUGIN_DIR = path.resolve(import.meta.dirname, "..");
const SKILLS = path.resolve(PLUGIN_DIR, "../../skills");
const PLUGIN_FILES = ["plugin.json", "mcp.json", "assets"];
const invokedFrom = env.invokedFrom();

const skills = readdirSync(SKILLS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const manifest = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(path.join(PLUGIN_DIR, "plugin.json"), "utf-8")));

const out = path.resolve(invokedFrom, process.argv[2] ?? `uicapsule-${manifest.version}.zip`);

const stage = mkdtempSync(path.join(tmpdir(), "uicapsule-openai-plugin-"));

try {
  for (const file of PLUGIN_FILES) {
    cpSync(path.join(PLUGIN_DIR, file), path.join(stage, file), { recursive: true });
  }

  cpSync(path.join(SKILLS, "NOTICES.md"), path.join(stage, "NOTICES.md"));

  for (const name of skills) {
    cpSync(path.join(SKILLS, name), path.join(stage, "skills", name), {
      errorOnExist: true,
      force: false,
      recursive: true,
    });
  }

  rmSync(out, { force: true });

  const zip = spawnSync("zip", ["-qr", "-X", out, "."], { cwd: stage, stdio: "inherit" });

  if (zip.status !== 0) {
    throw new Error(`zip exited with ${zip.status ?? zip.signal ?? "an error"}`);
  }

  console.log(
    `✓ ${path.relative(invokedFrom, out)} — ${skills.length} skills, version ${manifest.version}`,
  );
} finally {
  rmSync(stage, { force: true, recursive: true });
}
