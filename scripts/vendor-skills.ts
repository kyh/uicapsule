import { spawnSync } from "node:child_process";
import {
  cpSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { z } from "zod";

import { skillsCliEnv } from "./env.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const LOCK = path.join(ROOT, "skills-lock.json");
const SKILLS = path.join(ROOT, "skills");
const AGENT_SKILLS = path.join(ROOT, ".claude/skills");

const mode = z.enum(["sync", "update"]).parse(process.argv[2]);

const skillsCli = (cwd: string, args: string[]) => {
  const run = spawnSync("skills", args, {
    cwd,
    env: skillsCliEnv(),
    stdio: "inherit",
  });

  if (run.status !== 0) {
    throw new Error(
      `skills ${args.join(" ")} exited with ${run.status ?? run.signal ?? "an error"}`,
    );
  }
};

const inTempProject = (work: (dir: string) => void) => {
  const dir = mkdtempSync(path.join(tmpdir(), "uicapsule-skills-"));

  try {
    cpSync(LOCK, path.join(dir, "skills-lock.json"));
    work(dir);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

if (mode === "update") {
  inTempProject((dir) => {
    skillsCli(dir, ["update", "--project", "--yes"]);
    cpSync(path.join(dir, "skills-lock.json"), LOCK);
  });
}

const names = Object.keys(
  z
    .object({ skills: z.record(z.string(), z.unknown()) })
    .parse(JSON.parse(readFileSync(LOCK, "utf-8"))).skills,
);

inTempProject((dir) => {
  skillsCli(dir, ["experimental_install", "--frozen-lockfile", "--agent", "claude-code"]);

  for (const name of names) {
    rmSync(path.join(SKILLS, name), { force: true, recursive: true });
    cpSync(path.join(dir, ".claude/skills", name), path.join(SKILLS, name), { recursive: true });
  }
});

for (const entry of readdirSync(AGENT_SKILLS)) {
  const link = path.join(AGENT_SKILLS, entry);

  if (lstatSync(link).isSymbolicLink() && readlinkSync(link).startsWith("../../skills/")) {
    rmSync(link);
  }
}

const served = readdirSync(SKILLS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

for (const name of served) {
  symlinkSync(path.join("../../skills", name), path.join(AGENT_SKILLS, name));
}

console.log(
  `✓ ${names.length} skills restored, all ${served.length} in skills/ linked from .claude/skills`,
);
