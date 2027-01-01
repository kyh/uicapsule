import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { collectSource, patched, resolveShadcn } from "./upstream-source.ts";

const roots = ["src/registry/bases/base", "src"];

test("a file brings what it imports, and imports point at where each one lands", () => {
  const files = new Map([
    [
      "src/registry/bases/base/components/grid/grid.tsx",
      [
        'import { cn } from "cn";',
        'import type { Row } from "@/lib/types";',
        'import { Button } from "@/registry/bases/base/ui/button";',
        'import { Cell } from "./cell";',
        'import { Slot } from "../../../components/slot";',
      ].join("\n"),
    ],
    ["src/registry/bases/base/components/grid/cell.tsx", "export const Cell = 1;"],
    ["src/registry/bases/base/ui/button.tsx", "export const Button = 1;"],
    ["src/registry/bases/radix/ui/button.tsx", "export const Button = 2;"],
    ["src/lib/types.ts", "export type Row = string;"],
    ["src/lib/unused.ts", "export const unused = 1;"],
  ]);

  const collected = collectSource(files, { entries: ["components/grid/grid"], roots });

  assert.deepEqual([...collected.keys()].toSorted(), [
    "components/grid/cell.tsx",
    "components/grid/grid.tsx",
    "lib/types.ts",
    "ui/button.tsx",
  ]);

  assert.equal(collected.get("ui/button.tsx"), "export const Button = 1;");

  assert.equal(
    collected.get("components/grid/grid.tsx"),
    [
      'import { cn } from "cn";',
      'import type { Row } from "../../lib/types";',
      'import { Button } from "../../ui/button";',
      'import { Cell } from "./cell";',
      'import { Slot } from "../../../components/slot";',
    ].join("\n"),
  );
});

test("a file the repository no longer has is an error, not a broken copy", () => {
  const files = new Map([["src/lib/a.ts", 'import { b } from "@/lib/b";']]);

  assert.throws(() => collectSource(files, { entries: ["lib/a"], roots }), /@\/lib\/b/u);
  assert.throws(() => collectSource(files, { entries: ["lib/c"], roots }), /lib\/c/u);
});

test("icons become lucide's, and theme colors read the component's own variables", () => {
  const source = [
    'import { IconPlaceholder } from "@/registry/icons/icon-placeholder";',
    'const tint = "[--tint:var(--color-destructive)] bg-black/10 border text-sm";',
    "const Close = () => (",
    '  <IconPlaceholder\n    lucide="X"\n    tabler="IconX"\n    className="size-3 text-muted-foreground"\n  />',
    ");",
    'const field = "border-input dark:bg-input/30 hover:text-primary ring-foreground/10 from-border";',
  ].join("\n");

  assert.equal(
    resolveShadcn(source),
    [
      'import { X } from "lucide-react";',
      'const tint = "[--tint:var(--destructive)] bg-black/10 border text-sm";',
      "const Close = () => (",
      '  <X className="size-3 text-(--muted-foreground)" />',
      ");",
      'const field = "border-(--input) dark:bg-(--input)/30 hover:text-(--primary) ring-(--foreground)/10 from-(--border)";',
    ].join("\n"),
  );
});

describe("a temporary folder inside a git repository", () => {
  const repo = mkdtempSync(path.join(tmpdir(), "uicapsule-test-"));
  let files = new Map<string, string>();

  before(() => {
    const patch = path.join(repo, "kit.patch");

    execFileSync("git", ["init", "--quiet"], { cwd: repo });

    writeFileSync(
      patch,
      [
        "diff --git a/src/a.ts b/src/a.ts",
        "--- a/src/a.ts",
        "+++ b/src/a.ts",
        "@@ -1 +1 @@",
        "-const a = 1;",
        "+const a = 2;",
        "",
      ].join("\n"),
    );

    files = patched({ "src/a.ts": "const a = 1;\n" }, patch, repo);
  });

  after(() => {
    rmSync(repo, { force: true, recursive: true });
  });

  test("still gets our patch", () => {
    assert.equal(files.get("src/a.ts"), "const a = 2;\n");
  });
});
