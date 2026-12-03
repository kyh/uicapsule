import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { z } from "zod";

import { REPO_SKILLS } from "../apps/web/src/lib/agent/mcp-skills.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const PLUGIN = path.join(ROOT, "plugins/uicapsule");

if (existsSync(path.join(PLUGIN, "skills"))) {
  throw new Error("plugins/uicapsule/skills must not exist: skills come from .claude/skills");
}

const manifest = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(path.join(PLUGIN, "plugin.json"), "utf-8")));

const out = path.resolve(process.argv[2] ?? `uicapsule-${manifest.version}.zip`);
const stage = mkdtempSync(path.join(tmpdir(), "uicapsule-openai-plugin-"));
const bundle = path.join(stage, "uicapsule");

try {
  cpSync(PLUGIN, bundle, { recursive: true });

  for (const name of REPO_SKILLS) {
    cpSync(path.join(ROOT, ".claude/skills", name), path.join(bundle, "skills", name), {
      errorOnExist: true,
      force: false,
      recursive: true,
    });
  }

  rmSync(out, { force: true });

  const zip = spawnSync("zip", ["-qr", "-X", out, "."], { cwd: bundle, stdio: "inherit" });

  if (zip.status !== 0) {
    throw new Error(`zip exited with ${zip.status ?? zip.signal ?? "an error"}`);
  }

  console.log(
    `✓ ${path.relative(process.cwd(), out)} — ${REPO_SKILLS.length} skills, version ${manifest.version}`,
  );
} finally {
  rmSync(stage, { force: true, recursive: true });
}
