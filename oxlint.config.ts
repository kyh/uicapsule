import { defineConfig } from "oxlint";
import outtrue from "outtrue/configs/strict.json" with { type: "json" };
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";
import next from "ultracite/oxlint/next";
import react from "ultracite/oxlint/react";

const outtrueRules = Object.fromEntries(
  Object.keys(outtrue.rules).map((rule) => [rule, "error" as const]),
);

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
  jsPlugins: [...landmines.jsPlugins, ...outtrue.jsPlugins, "./scripts/lint/uicapsule-plugin.ts"],
  settings: {
    outtrue: {
      alias: { "#/": "src/", "@repo/ui/components/": "../../packages/ui/src/components/" },
      primitives: ["@repo/ui/components/", "src/components"],
    },
  },
  options: { denyWarnings: true, reportUnusedDisableDirectives: "error", typeAware: true },
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    ".wxt",
    ".claude",
    ".agents",
    "apps/web/agent/skills",
    "/skills",
    "references/spreadsheet/tablecn",
    ".codex",
    ".playwright-mcp",
  ],
  overrides: [
    {
      files: ["apps/**", "packages/**"],
      rules: {
        ...outtrueRules,
        "outtrue/index-in-sync": "off",
        "outtrue/layout-only-classname": [
          "error",
          {
            allow: ["^capitalize$", "^cursor-"],
            allowFor: {
              Logo: ["^bg-", "^rounded-", "^text-"],
              Skeleton: ["^rounded", "^text-"],
              Spinner: ["^text-"],
            },
          },
        ],
        "outtrue/logical-properties": "off",
        "outtrue/text-contrast": ["error", { level: "AA" }],
      },
    },
    {
      files: ["**/env.ts"],
      rules: { "node/no-process-env": "off" },
    },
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
      files: ["references/**", "scripts/templates/**"],
      rules: { "import/extensions": "off" },
    },
    {
      files: ["packages/ui/**"],
      rules: {
        "outtrue/layout-only-classname": "off",
        "outtrue/no-important": ["error", { allow: ["^top-1/2!$"] }],
        "outtrue/no-reach-in-selectors": "off",
      },
    },
  ],
  rules: {
    "anti-slop/require-safety-comment-for-type-assertion": "off",
    "import/extensions": ["error", "always", { checkTypeImports: true, ignorePackages: true }],
    "node/no-process-env": "error",
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/no-floating-promises": [
      "error",
      {
        allowForKnownSafeCalls: [
          { from: "package", package: "node:test", name: ["describe", "it", "suite", "test"] },
        ],
      },
    ],
    "uicapsule/no-auth-fetch-options": "error",
    "uicapsule/no-server-actions": "error",
  },
});
