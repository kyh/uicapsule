import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { z } from "zod";

const ROOT = path.resolve(import.meta.dirname, "..");
const MANIFEST = path.join(ROOT, "openai-plugin");
const SKILLS = path.join(ROOT, "skills");

if (existsSync(path.join(MANIFEST, "skills"))) {
  throw new Error("openai-plugin/skills must not exist: skills come from skills/");
}

const skills = readdirSync(SKILLS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const manifest = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(path.join(MANIFEST, "plugin.json"), "utf-8")));

const out = path.resolve(process.argv[2] ?? `uicapsule-${manifest.version}.zip`);
const stage = mkdtempSync(path.join(tmpdir(), "uicapsule-openai-plugin-"));

try {
  cpSync(MANIFEST, stage, { recursive: true });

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
    `✓ ${path.relative(process.cwd(), out)} — ${skills.length} skills, version ${manifest.version}`,
  );
} finally {
  rmSync(stage, { force: true, recursive: true });
}
