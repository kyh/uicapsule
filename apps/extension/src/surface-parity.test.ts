import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { callsIn, parityProblems } from "@repo/contract/surface-parity";

const SAVES_ONLY = "The extension only saves what is on the page. The site does the rest.";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {},
  gaps: {
    "admin.archive": SAVES_ONLY,
    "admin.components": SAVES_ONLY,
    "admin.markReady": SAVES_ONLY,
    "admin.requests": SAVES_ONLY,
    "reference.components": SAVES_ONLY,
    "reference.setComponentVisibility": SAVES_ONLY,
    "reference.unpublish": SAVES_ONLY,
    "reference.build": SAVES_ONLY,
    "reference.get": SAVES_ONLY,
    "reference.list": SAVES_ONLY,
    "reference.preview": SAVES_ONLY,
    "reference.remove": SAVES_ONLY,
    "reference.update": SAVES_ONLY,
    "user.account": SAVES_ONLY,
    "user.connectSkills": SAVES_ONLY,
    "user.disconnectSkills": SAVES_ONLY,
    "user.revokeApp": SAVES_ONLY,
  },
};

const files = await readdir(import.meta.dirname, { recursive: true });

const sources = await Promise.all(
  files.flatMap((file) =>
    /(?<!\.test)\.tsx?$/u.test(file)
      ? [readFile(path.join(import.meta.dirname, file), "utf-8")]
      : [],
  ),
);

test("the extension does what the contract does, or says why not", () => {
  assert.deepEqual(parityProblems(EXCEPTIONS, sources.flatMap(callsIn)), []);
});
