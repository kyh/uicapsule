import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";
import next from "ultracite/oxlint/next";
import react from "ultracite/oxlint/react";

const noDatabase = {
  group: ["@repo/db", "@repo/db/**"],
  message: "Only @repo/service talks to the database. Go through an oRPC procedure.",
};

const noService = {
  group: ["@repo/service", "@repo/service/**"],
  message: "@repo/service is server code. Type against @repo/contract.",
};

const noNode = {
  regex: "^node:",
  message: "@repo/contract ships to browsers. Node built-ins belong in @repo/service.",
};

export default defineConfig({
  extends: [core, react, antiSlop, landmines],
  jsPlugins: landmines.jsPlugins,
  options: { denyWarnings: true, reportUnusedDisableDirectives: "error", typeAware: true },
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    ".wxt",
    ".claude",
    ".agents",
    "apps/web/agent/skills",
    ".codex",
    ".playwright-mcp",
  ],
  overrides: [
    { files: ["apps/web/**"], plugins: next.plugins, rules: next.rules },
    {
      files: ["apps/web/**"],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase] }] },
    },
    {
      files: [
        "apps/extension/**",
        "packages/ui/**",
        "packages/inspector/**",
        "packages/mcp-app/**",
        "packages/contract/**",
      ],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase, noService] }] },
    },
    {
      files: ["packages/contract/src/**"],
      excludeFiles: ["**/*.test.ts"],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase, noService, noNode] }] },
    },
    {
      files: [
        "packages/{contract,db,inspector,service}/**",
        "scripts/**",
        "apps/extension/src/**/*.test.ts",
        "apps/web/src/lib/{preview-controls,preview-protocol}.ts",
        "apps/web/src/lib/content/{content-categories,content-schema,preview-shell}.ts",
      ],
      excludeFiles: ["scripts/templates/**"],
      rules: {
        "import/extensions": ["error", "always", { checkTypeImports: true, ignorePackages: true }],
      },
    },
  ],
  rules: {
    "anti-slop/require-safety-comment-for-type-assertion": "off",
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/no-floating-promises": [
      "error",
      {
        allowForKnownSafeCalls: [
          { from: "package", package: "node:test", name: ["describe", "it", "suite", "test"] },
        ],
      },
    ],
  },
});
