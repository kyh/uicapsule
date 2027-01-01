import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { validateComponentDirectory } from "./component-validation.ts";

const validMeta = {
  addedAt: "2026-01-01",
  description: "Example.",
  name: "Example",
  tags: ["effects"],
};

const fixture = async (context: TestContext, files: [string, string][]) => {
  const directory = await mkdtemp(path.join(tmpdir(), "uicapsule-registry-"));
  context.after(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  const defaults: [string, string][] = [
    ["meta.json", JSON.stringify(validMeta)],
    ["package.json", JSON.stringify({ dependencies: { react: "catalog:" } })],
    ["preview.tsx", "export default function Preview() { return null; }"],
  ];

  await Promise.all(
    [...new Map([...defaults, ...files])].map(async ([relativePath, source]) => {
      const target = path.join(directory, relativePath);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, source);
    }),
  );

  return directory;
};

test("accepts portable imports without confusing comments or examples for dependencies", async (context) => {
  const directory = await fixture(context, [
    [
      "example.tsx",
      `import type { ReactNode } from "react";
       import "./style.css";
       // import { cn } from "@repo/ui";
       const example = 'import { cn } from "@repo/ui"';
       export const Example = ({ children }: { children: ReactNode }) => <div>{children}</div>;`,
    ],
    ["style.css", "/* @import '@repo/ui'; */\n.example { color: red; }"],
  ]);

  assert.deepEqual(await validateComponentDirectory(directory), []);
});

test("rejects private imports, reexports, dynamic imports, require, and relative escapes", async (context) => {
  const directory = await fixture(context, [
    [
      "example.tsx",
      `import { Button } from "@repo/ui/components/button";
       import type { ContractClient } from "@repo/contract";
       export { cn } from "@repo/ui/lib/utils";
       export * from "../../packages/ui/src/lib/utils";
       const dynamic = import("@repo/service");
       const cjs = require("@repo/db");
       const alias = import("@/lib/references/component-data");
       const subpath = import("#/lib/references/component-data.ts");`,
    ],
    ["style.css", '@import "@repo/ui/globals.css";'],
  ]);

  const issues = await validateComponentDirectory(directory);
  assert.equal(issues.length, 9);

  for (const dependency of [
    "button",
    "utils",
    "@repo/contract",
    "@repo/service",
    "@repo/db",
    "@/lib",
    "#/lib",
    "globals.css",
  ]) {
    assert.ok(
      issues.some((issue) => issue.includes(dependency)),
      dependency,
    );
  }

  assert.ok(issues.some((issue) => issue.includes("import escapes component directory")));
});

test("rejects workspace-only dependencies in every dependency group", async (context) => {
  const directory = await fixture(context, [
    [
      "package.json",
      JSON.stringify({
        dependencies: { "@repo/ui": "1.0.0", shared: "workspace:*" },
        devDependencies: { tools: "file:../../tools" },
        peerDependencies: { shared: "link:../shared" },
      }),
    ],
  ]);

  const issues = await validateComponentDirectory(directory);
  assert.equal(issues.length, 4);
});

test("requires valid metadata and a real preview before publishing a local component", async (context) => {
  const directory = await fixture(context, [["meta.json", JSON.stringify({ name: 42 })]]);
  const issues = await validateComponentDirectory(directory);
  assert.ok(issues.some((issue) => issue.startsWith("name:")));
  await writeFile(
    path.join(directory, "meta.json"),
    JSON.stringify({ ...validMeta, tags: ["effects", "controls"] }),
  );
  const tagIssues = await validateComponentDirectory(directory);
  assert.ok(tagIssues.some((issue) => issue.startsWith("tags:")));
  await writeFile(
    path.join(directory, "meta.json"),
    JSON.stringify({ ...validMeta, cover: "https://cdn.example.com/x/x.mp4" }),
  );
  const coverIssues = await validateComponentDirectory(directory);
  assert.ok(coverIssues.some((issue) => issue.startsWith("cover:")));
  await writeFile(path.join(directory, "meta.json"), JSON.stringify(validMeta));
  await rm(path.join(directory, "preview.tsx"));
  assert.deepEqual(await validateComponentDirectory(directory), ["missing preview.tsx"]);
});

test("asks for a copy of every GitHub registry a component showcases", async (context) => {
  const upstream = {
    item: "knobs/knob",
    registries: { dials: "ada/dials", hosted: "@ada", knobs: "ada/knobs" },
    url: "https://ada.example/",
  };

  const lock = { knobs: { commit: "a".repeat(40), sources: ["https://cdn.example/"] } };

  const directory = await fixture(context, [
    ["meta.json", JSON.stringify({ ...validMeta, upstream })],
    ["upstream.lock.json", JSON.stringify(lock)],
  ]);

  assert.deepEqual(await validateComponentDirectory(directory), [
    "upstream.lock.json: no copy of dials; run pnpm upstream:refresh",
  ]);
});
