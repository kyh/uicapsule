import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

import { REPO_SKILLS } from "../apps/web/src/lib/agent/mcp-skills.ts";

const ROOT = path.join(import.meta.dirname, "..");
const PLUGIN = path.join(ROOT, "plugins/uicapsule");
const STAGE = path.join(ROOT, "dist/plugin/uicapsule");
const ZIP = path.join(ROOT, "dist/plugin/uicapsule.zip");

if (existsSync(path.join(PLUGIN, "skills"))) {
  throw new Error("plugins/uicapsule/skills must not exist: skills come from .claude/skills");
}

rmSync(path.dirname(STAGE), { force: true, recursive: true });

mkdirSync(STAGE, { recursive: true });

cpSync(PLUGIN, STAGE, { recursive: true });

for (const name of REPO_SKILLS) {
  cpSync(path.join(ROOT, ".claude/skills", name), path.join(STAGE, "skills", name), {
    recursive: true,
  });
}

execFileSync("zip", ["-qrX", ZIP, ".", "-x", ".*", "*/.*"], { cwd: STAGE, stdio: "inherit" });

console.log(`[pack-plugin] ${path.relative(ROOT, ZIP)}: ${REPO_SKILLS.length} skills + mcp.json`);
