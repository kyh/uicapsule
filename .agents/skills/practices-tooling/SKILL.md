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
| One default catalog holds every version two or more workspaces share. `catalogPrune` drops an entry no manifest uses. | `pnpm-workspace.yaml` | [Settings: catalogPrune](https://pnpm.io/settings/other#catalogprune) |
| Releases wait 24 hours. The age is set explicitly, which makes it strict: pnpm fails rather than fall back to a too-new version. | `pnpm-workspace.yaml` | [Settings: minimumReleaseAgeStrict](https://pnpm.io/settings/dependency-resolution#minimumreleaseagestrict) |
| An exception is an exact version under `minimumReleaseAgeExclude`. `minimumReleaseAgeExcludePrune` removes it once it has aged in. | `pnpm-workspace.yaml` | [Settings: minimumReleaseAgeExcludePrune](https://pnpm.io/settings/dependency-resolution#minimumreleaseageexcludeprune) |

## Turborepo

| Practice | Where | Upstream |
| --- | --- | --- |
| Code generation is its own cached task, `generate`, that `typecheck` depends on (`next typegen`, `wxt prepare`). A package `turbo.json` names its outputs, since array keys replace the root's. | `turbo.json`, `apps/{web,extension}/turbo.json` | [Package configurations](https://turborepo.dev/docs/reference/package-configurations) |
| The web build's cache key includes the root `.env`, since the build loads it and turbo does not. | `apps/web/turbo.json` | [Using environment variables](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables) |
| Env keys a task reads are declared in `globalEnv` (strict mode strips the rest); platform keys pass through unhashed. `env.test.ts` holds the lists equal to the env schema and `.env.example`. | `turbo.json`, `packages/service/src/env.test.ts` | [Configuration: globalEnv](https://turborepo.dev/docs/reference/configuration) |
| A test script sets the few values its suite needs inline (a public assets origin, a database URL, a blank token), because turbo loads no `.env` into a task and a test must not depend on a developer's. | `apps/web/package.json` `test`, `packages/service/package.json` `test` | [Using environment variables](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables) |

## TypeScript

| Practice | Where | Upstream |
| --- | --- | --- |
| Every workspace tsconfig states `types`: `["node"]` where the program runs on Node, `[]` where it must not assume it. `@types/node` tracks the pinned Node major. | each `tsconfig.json`, `pnpm-workspace.yaml` | [TSConfig: types](https://www.typescriptlang.org/tsconfig/types.html) |
| The editor runs the TypeScript 7 native language server. | `.vscode/settings.json`, `.vscode/extensions.json` | [typescript-go](https://github.com/microsoft/typescript-go) |

## Node as the TypeScript runner

| Practice | Where | Upstream |
| --- | --- | --- |
| `engines.node` names one major, `26.x`, in the root and in `apps/web`: Vercel reads it from the project's root-directory `package.json` (`apps/web`), takes only the major and deploys its latest release; CI installs the same major. | `package.json`, `apps/web/package.json`, `.github/workflows/ci.yml` | [Vercel: Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) |
| pnpm installs that Node itself and runs scripts on it: `devEngines.runtime` names it with `onFail: "warn"` (npm reads the field too, and would refuse to run), and `runtimeOnFail: download` makes pnpm fetch it. | `package.json`, `pnpm-workspace.yaml` | [package.json: devEngines.runtime](https://pnpm.io/package_json#devenginesruntime) |
| TypeScript runs on plain `node`: type stripping is on by default and stable. No loader or build step: `node scripts/x.ts`, `node --test`. | root `scripts/`, every workspace's `test`, `sign-in-code`, `push:check` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html) |
| Those workspaces extend `@kyh/tsconfig/node.json`, the tsconfig Node's guide recommends (`NodeNext`, `rewriteRelativeImportExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`), and their relative imports carry `.ts`. Workspaces that compile their source (`apps/web`, `apps/extension`, `packages/inspector`, the root) set `allowImportingTsExtensions`. | `tsconfig.json` in `packages/{contract,db,service}` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html) |
| `tsx` is declared once, in the root `package.json` (pnpm puts its bin on every workspace's `PATH`), and runs only what Node cannot load: a tsconfig `paths` alias (the `apps/web` tests) or extensionless `content/*` source, which ships verbatim to registry consumers (the root `scripts/**/*.test.ts`). An extensionless relative import elsewhere is not a reason: add the extension. | root `package.json`, `apps/web/package.json` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html) |
| Scripts load the root `.env` through `dotenv-cli`, not `node --env-file`: the non-node tools (`drizzle-kit`, `next`, `eve`) need it anyway. | `with-env` scripts | [Node.js CLI: --env-file](https://nodejs.org/api/cli.html#--env-filefile) |

## oxlint

| Practice | Where | Upstream |
| --- | --- | --- |
| Type assertions are banned (`assertionStyle: "never"`); `as const` and `satisfies` remain. The preset's safety-comment rule is off because every assertion it would comment on is already an error. | `oxlint.config.ts` | [consistent-type-assertions](https://oxc.rs/docs/guide/usage/linter/rules/typescript/consistent-type-assertions.html) |
| Strictness lives in config `options` (`denyWarnings`, `reportUnusedDisableDirectives`, `typeAware`), so the CLI, `lint:fix` and the editor agree. A suppression is `// oxlint-disable-next-line rule -- reason`. | `oxlint.config.ts` | [Config file reference](https://oxc.rs/docs/guide/usage/linter/config-file-reference.html) |
| Package walls are `no-restricted-imports` overrides per directory. | `oxlint.config.ts` | [no-restricted-imports](https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-restricted-imports.html) |
| Relative imports carry their extension where Node runs the source (`import/extensions`, type imports included): `scripts/`, `packages/{contract,db,inspector,service}`, the extension's tests and the `apps/web/src/lib` modules scripts import. | `oxlint.config.ts` | [import/extensions](https://oxc.rs/docs/guide/usage/linter/rules/import/extensions.html) |

## knip

| Practice | Where | Upstream |
| --- | --- | --- |
| `pnpm knip` is a gate in `verify` and CI: unused files, exports and dependencies fail. `content/*` is left out (the app reads it off the filesystem, never by import); an export only generated code calls is tagged `@public`. | `knip.json`, root `package.json` | [knip: getting started](https://knip.dev/overview/getting-started) |

## GitHub Actions

| Practice | Where | Upstream |
| --- | --- | --- |
| CI runs with a read-only token (`permissions: contents: read`). | `.github/workflows/ci.yml` | [Workflow syntax: permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions) |
| Checkout does not persist credentials; no CI step pushes, and the Claude action sets its own. | `.github/workflows/*.yml` | [actions/checkout](https://github.com/actions/checkout) |
| Actions are referenced by full semver tag and locked to their commits, transitive ones included, in `actions.lock`. After adding, removing or bumping a `uses:`, run `gh actions-lock` (extension `github/gh-actions-lock`) and commit the lockfile. Bumps are by hand; there is no Dependabot, so CI's `lockfile` job (the extension's `verify` action) fails a push or PR whose lockfile is out of step. | `.github/workflows/*.yml`, `.github/workflows/actions.lock` | [Workflow dependency lockfiles](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles), [Lock workflow dependencies](https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies), [gh-actions-lock: verify in CI](https://github.com/github/gh-actions-lock) |
| `pnpm/setup` gets no `runtime` input: it installs the newest release in the `devEngines.runtime` range (`26.x`, the current LTS), not the lockfile's. | `.github/workflows/*.yml` | [pnpm/setup](https://github.com/pnpm/setup) |

## Agent instructions

| Practice | Where | Upstream |
| --- | --- | --- |
| `AGENTS.md` is the only instruction file. There is no `CLAUDE.md`: Claude Code reads `AGENTS.md` natively, and ignores it when a `CLAUDE.md` exists. The root file stays near the 200 lines the guide targets. | `AGENTS.md` | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
| A directory with rules of its own carries a nested `AGENTS.md`, loaded when an agent opens a file there. | `apps/{web,extension}/AGENTS.md`, `content/AGENTS.md` | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
