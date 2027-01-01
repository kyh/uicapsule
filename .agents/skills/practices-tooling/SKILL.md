---
name: practices-tooling
description: How this repo does Tooling and the public docs each convention follows (pnpm, Turborepo, TypeScript and tsconfig, Node as the script runner, oxlint, knip, GitHub Actions and agent instruction files). Use before changing package.json scripts, pnpm-workspace.yaml, turbo.json, a tsconfig, the lint config, knip.json, a workflow or AGENTS.md, so the change follows the current upstream guide.
---

# Tooling practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

## pnpm

| Practice | Where | Upstream |
| --- | --- | --- |
| One default catalog holds every version two or more workspaces share, under `catalog.entries`; `catalog.unused: prune` drops an entry no manifest uses. | `pnpm-workspace.yaml` | [Settings: catalog.entries and catalog.unused](https://pnpm.io/settings/other#catalogentries-and-catalogunused) |
| An optional dependency the repo never needs is removed with an `overrides` entry `"<pkg>:optional": "-"`, not `ignoredOptionalDependencies`, which pnpm 13 drops. | `pnpm-workspace.yaml` | [Settings: overrides](https://pnpm.io/settings/dependency-resolution#overrides) |
| Releases wait 24 hours. The age is set explicitly, which makes it strict: pnpm fails rather than fall back to a too-new version. | `pnpm-workspace.yaml` | [Settings: minimumReleaseAgeStrict](https://pnpm.io/settings/dependency-resolution#minimumreleaseagestrict) |
| An exception is an exact version under `minimumReleaseAgeExclude`. `minimumReleaseAgeExcludePrune` removes it once it has aged in. | `pnpm-workspace.yaml` | [Settings: minimumReleaseAgeExcludePrune](https://pnpm.io/settings/dependency-resolution#minimumreleaseageexcludeprune) |

## Turborepo

| Practice | Where | Upstream |
| --- | --- | --- |
| Code generation is its own cached task, `generate`, that `typecheck` depends on (`next typegen`, `wxt prepare`). A package `turbo.json` names its outputs, since array keys replace the root's. | `turbo.json`, `apps/{web,extension}/turbo.json`, `packages/mcp-app/turbo.json` | [Package configurations](https://turborepo.dev/docs/reference/package-configurations) |
| The web build's cache key includes the root `.env`, since the build loads it and turbo does not. | `apps/web/turbo.json` | [Using environment variables](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables) |
| The web build caches `.next` without `cache/` and `dev/`: `next dev` writes gigabytes to `.next/dev`, and every build would store them again. | `turbo.json`, `apps/web/turbo.json` | [Configuration: outputs](https://turborepo.dev/docs/reference/configuration#outputs) |
| Env keys a task reads are declared in `globalEnv` (strict mode strips the rest); platform keys pass through unhashed. `env.test.ts` holds the lists equal to the env schema and `.env.example`. | `turbo.json`, `packages/service/src/env.test.ts` | [Configuration: globalEnv](https://turborepo.dev/docs/reference/configuration) |
| A test script sets the few values its suite needs inline (a public assets origin, a database URL, a blank token), because turbo loads no `.env` into a task and a test must not depend on a developer's. | `apps/web/package.json` `test`, `packages/service/package.json` `test` | [Using environment variables](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables) |

## TypeScript

| Practice | Where | Upstream |
| --- | --- | --- |
| Every workspace tsconfig states `types`: `["node"]` where the program runs on Node, `[]` where it must not assume it. `@types/node` tracks the pinned Node major. | each `tsconfig.json`, `pnpm-workspace.yaml` | [TSConfig: types](https://www.typescriptlang.org/tsconfig/types.html) |
| Every workspace tsconfig sets `incremental: false` over `@kyh/tsconfig`'s `incremental` + `tsBuildInfoFile`: TypeScript 7.0's incremental check keeps an unchanged file's old errors when a global declaration changes (`next typegen` rewriting `.next/types/routes.d.ts`, an `@types` bump), so a route added after a failing run still fails. Turbo caches the `typecheck` task's result instead; it has no outputs. Revisit when typescript-go rechecks on global changes. | each `tsconfig.json`, `turbo.json` | [TSConfig: incremental](https://www.typescriptlang.org/tsconfig/incremental.html), [Turborepo: caching](https://turborepo.dev/docs/crafting-your-repository/caching) |
| The editor runs the TypeScript 7 native language server. | `.vscode/settings.json`, `.vscode/extensions.json` | [typescript-go](https://github.com/microsoft/typescript-go) |
| `typecheck` runs `tsrs --noEmit`, the Rust port of TypeScript 7.1, in every workspace. It sits in the root manifest and pnpm puts the root's binaries on each script's path. `typescript` stays installed for what loads it: Next, WXT and the editor. | root `package.json`, every `typecheck` script | [tsrs](https://github.com/oxc-project/tsrs), [pnpm run](https://pnpm.io/cli/run) |

## Node as the TypeScript runner

| Practice | Where | Upstream |
| --- | --- | --- |
| `engines.node` names one major, `26.x`, in the root and in `apps/web`: Vercel reads it from the project's root-directory `package.json` (`apps/web`), takes only the major and deploys its latest release; CI installs the same major. | `package.json`, `apps/web/package.json`, `.github/workflows/ci.yml` | [Vercel: Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) |
| pnpm installs that Node itself and runs scripts on it: `devEngines.runtime` names it with `onFail: "warn"` (npm reads the field too, and would refuse to run), and `runtimeOnFail: download` makes pnpm fetch it. | `package.json`, `pnpm-workspace.yaml` | [package.json: devEngines.runtime](https://pnpm.io/package_json#devenginesruntime) |
| A pnpm script installs first when `node_modules` is missing or behind the lockfile (`verifyDepsBeforeRun: install`). If that install fails, pnpm warns and still runs the script, on the old packages. | `pnpm-workspace.yaml` | [pnpm: verifyDepsBeforeRun](https://pnpm.io/settings/build#verifydepsbeforerun) |
| TypeScript runs on plain `node`: type stripping is on by default and stable. No loader or build step: `node scripts/x.ts`, `node --test`. | root `scripts/`, every workspace's `test`, `sign-in-code`, `push:check` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html) |
| `apps/openai-plugin` and `packages/{contract,db,service}` extend `@kyh/tsconfig/node.json`, the tsconfig Node's guide recommends (`NodeNext`, `rewriteRelativeImportExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`). The other workspaces Node runs code from (`apps/web`, `apps/extension`, `packages/inspector`, the root) add `erasableSyntaxOnly` and `verbatimModuleSyntax` to their own base; every workspace that writes `.ts`/`.tsx` in a specifier sets `allowImportingTsExtensions`. | `tsconfig.json` in every workspace, root | [Node.js: TypeScript](https://nodejs.org/api/typescript.html) |
| No tsx, loader or build step. Type stripping resolves nothing, so an import names its file: relative and `#/` imports carry `.ts`/`.tsx`. A package with no `exports` map needs its file path where Node loads it (`next/server.js` in the route tests). | every `test` script | [Node.js: TypeScript](https://nodejs.org/api/typescript.html), [Node.js: mandatory file extensions](https://nodejs.org/api/esm.html#mandatory-file-extensions) |
| No tsconfig `paths`. An alias is `"#/*": "./src/*"` in the workspace's `package.json` `imports`, imported with its extension (`#/lib/utils.ts`), so Node, TypeScript, Turbopack, Vite (WXT), knip and the shadcn CLI resolve one map. `#/` needs Node 24.14 / 25.4+ and TypeScript 6.0+. Another workspace's code goes through that package's `exports` (`@repo/ui/components/button`). | `package.json` `imports` in `apps/{web,extension}`, `packages/ui` | [Node.js: subpath imports](https://nodejs.org/api/packages.html#subpath-imports), [TypeScript: package.json imports](https://www.typescriptlang.org/docs/handbook/modules/reference.html#packagejson-imports-and-self-name-imports), [TypeScript 6.0: `#/` subpath imports](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/) |
| Node runs no `.tsx` and no JSX: a test imports only `.ts` modules, so logic a component needs lives in a `.ts` beside it. `references/*` keeps extensionless relative imports (a consumer's bundler resolves them), so a test of content source loads it through Vite's module runner (`runnerImport`), not Node's resolver. | `apps/web/src/lib`, `scripts/seeded-random.test.ts` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html), [Vite: runnerImport](https://vite.dev/guide/api-javascript#runnerimport) |
| Scripts load the root `.env` through `dotenv-cli`, not `node --env-file`: the non-node tools (`drizzle-kit`, `next`, `eve`) need it anyway. | `with-env` scripts | [Node.js CLI: --env-file](https://nodejs.org/api/cli.html#--env-filefile) |

## oxlint

| Practice | Where | Upstream |
| --- | --- | --- |
| Type assertions are banned (`assertionStyle: "never"`); `as const` and `satisfies` remain. The preset's safety-comment rule is off because every assertion it would comment on is already an error. | `oxlint.config.ts` | [consistent-type-assertions](https://oxc.rs/docs/guide/usage/linter/rules/typescript/consistent-type-assertions.html) |
| Strictness lives in config `options` (`denyWarnings`, `reportUnusedDisableDirectives`, `typeAware`), so the CLI, `lint:fix` and the editor agree. A suppression is `// oxlint-disable-next-line rule -- reason`. | `oxlint.config.ts` | [Config file reference](https://oxc.rs/docs/guide/usage/linter/config-file-reference.html) |
| Interface rules are outtrue's `strict` preset, on `apps/` and `packages/`. Off or loosened: `logical-properties`, which upstream says to turn on only for a project that ships a right-to-left language; `index-in-sync`, since there is no component index; `text-contrast` measures WCAG AA, not the default APCA; in `packages/ui`, the two rules against restyling a primitive, since primitives there build on each other. | `oxlint.config.ts` | [outtrue: rules](https://github.com/jakubkrehel/outtrue#rules), [outtrue: options](https://github.com/jakubkrehel/outtrue/blob/main/OPTIONS.md) |
| `process.env` is read only in a file named `env.ts`, one per runtime (`node/no-process-env`, off for `**/env.ts`). Each reader trims a value and turns a blank one into `undefined`, so `??` fallbacks work. A read the bundler inlines is written out in full (`process.env.NEXT_PUBLIC_…`). | `oxlint.config.ts`, `*/env.ts` | [no-process-env](https://oxc.rs/docs/guide/usage/linter/rules/node/no-process-env.html) |
| Rules only this repo needs are a JS plugin, `uicapsule/*`: `no-auth-fetch-options` (one better-auth call style) and `no-server-actions` (one mutation path). A recurring review finding becomes a rule here, not a sentence in `AGENTS.md`. | `scripts/lint/uicapsule-plugin.ts` | [JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins.html) |
| Package walls are `no-restricted-imports` overrides per directory. | `oxlint.config.ts` | [no-restricted-imports](https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-restricted-imports.html) |
| Relative and `#/` imports carry their extension (`import/extensions`, type imports included) everywhere but `references/*` and `scripts/templates`, which ship to registry consumers as written. | `oxlint.config.ts` | [import/extensions](https://oxc.rs/docs/guide/usage/linter/rules/import/extensions.html) |
| Type-aware rules run on tsrs: oxlint uses it whenever `tsrs` is installed, so there is no `oxlint-tsgolint`. `pnpm lint --type-check` adds type errors to a lint run, for a quick pass while editing; it covers only the files oxlint lints, so `typecheck` stays the gate. | `package.json`, `oxlint.config.ts` | [Type-aware linting](https://oxc.rs/docs/guide/usage/linter/type-aware.html) |

## knip

| Practice | Where | Upstream |
| --- | --- | --- |
| `pnpm knip` is a gate in `verify` and CI: unused files, exports and dependencies fail. `references/*` is left out (the app reads it off the filesystem, never by import); an export only generated code calls is tagged `@public`. | `knip.json`, root `package.json` | [knip: getting started](https://knip.dev/overview/getting-started) |
| knip's catalog issue types are excluded: knip reads only the flat `catalog` map, not `catalog.entries`, and pnpm already prunes unused entries (`catalog.unused: prune`) and fails an install on an unresolved `catalog:` reference. Drop the exclusion once knip reads `catalog.entries`. | `knip.json` | [knip: catalogs](https://knip.dev/features/catalogs) |

## GitHub Actions

| Practice | Where | Upstream |
| --- | --- | --- |
| CI runs with a read-only token (`permissions: contents: read`). | `.github/workflows/ci.yml` | [Workflow syntax: permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions) |
| Checkout does not persist credentials. The one step that pushes (`upstream-copies.yml`) hands git the job's token through `gh auth setup-git`, and the Claude action sets its own. | `.github/workflows/*.yml` | [actions/checkout](https://github.com/actions/checkout) |
| A job that opens a pull request raises only its own token to `contents: write` and `pull-requests: write`, and the repository setting "Allow GitHub Actions to create and approve pull requests" must be on. CI on such a pull request waits for "Approve workflows to run". | `.github/workflows/upstream-copies.yml` | [GITHUB_TOKEN: when it triggers workflow runs](https://docs.github.com/en/actions/concepts/security/github_token#when-github_token-triggers-workflow-runs) |
| Actions are referenced by full semver tag and locked to their commits, transitive ones included, in `actions.lock`. After adding, removing or bumping a `uses:`, run `gh actions-lock` (extension `github/gh-actions-lock`) and commit the lockfile. Bumps are by hand; there is no Dependabot, so CI's `lockfile` job (the extension's `verify` action) fails a push or PR whose lockfile is out of step. | `.github/workflows/*.yml`, `.github/workflows/actions.lock` | [Workflow dependency lockfiles](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles), [Lock workflow dependencies](https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies), [gh-actions-lock: verify in CI](https://github.com/github/gh-actions-lock) |
| The web app builds once per run, in `smoke`, which then starts it; `ci` runs the static checks beside it. Values both jobs read sit in the workflow-level `env`, a job's own in its `env`. | `.github/workflows/ci.yml` | [Workflow syntax: env](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#env) |
| `pnpm/setup` gets no `runtime` input: it installs the newest release in the `devEngines.runtime` range (`26.x`, the current LTS), not the lockfile's. | `.github/workflows/*.yml` | [pnpm/setup](https://github.com/pnpm/setup) |
| Turborepo's cache lasts between runs through `actions/cache` on `.turbo/cache`, one entry per job and commit, restored from the last commit with the same Node version and lockfile. The Node version is in the key because CI installs the newest 26.x and Turborepo doesn't hash it. `TURBO_CACHE_MAX_SIZE` keeps an entry from growing without end; `cacheMaxSize` does the same for a local cache. Tests are never cached (`turbo.json`). | `.github/workflows/ci.yml`, `turbo.json` | [Turborepo: GitHub Actions](https://turborepo.dev/docs/guides/ci-vendors/github-actions), [Configuration: cacheMaxSize](https://turborepo.dev/docs/reference/configuration) |

## Agent instructions

| Practice | Where | Upstream |
| --- | --- | --- |
| `AGENTS.md` is the only instruction file. There is no `CLAUDE.md`: Claude Code reads `AGENTS.md` natively, and ignores it when a `CLAUDE.md` exists. The root file stays near the 200 lines the guide targets. | `AGENTS.md` | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
| A directory with rules of its own carries a nested `AGENTS.md`, loaded when an agent opens a file there. | `apps/{web,extension}/AGENTS.md`, `references/AGENTS.md` | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
