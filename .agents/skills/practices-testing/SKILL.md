---
name: practices-testing
description: How this repo does Testing and the public docs each convention follows (the runner, where tests live, database suites and test helpers). Use before writing or changing tests, database suites, test helpers or test scripts, so the change follows the current upstream guide.
---

# Testing practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

| Practice | Where | Upstream |
| --- | --- | --- |
| Tests run on Node's built-in runner with `node:assert/strict`, on plain `node --test`: no tsx, loader, vitest, jest or runner config. | each workspace's `test` script | [Node.js test runner](https://nodejs.org/api/test.html) |
| A test sits beside its subject as `*.test.ts`, which is how the runner finds it; shared helpers are `src/test-support/<name>.test-utils.ts`. No module mocks, stubbed globals, fixed sleeps or retries. | `packages/*/src`, `apps/*/src`, `scripts/` | [Node.js test runner](https://nodejs.org/api/test.html) |
| A test imports only `.ts` modules, never `.tsx`: Node strips types but runs no JSX, so logic a component needs lives in a `.ts` beside it. Only a test that must render a component would add vitest, beside `node:test`; none does. Content source, whose imports stay extensionless, loads through Vite's `runnerImport`. | `test` scripts, `scripts/seeded-random.test.ts` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html), [Vite: runnerImport](https://vite.dev/guide/api-javascript#runnerimport) |
| A test that touches the database runs against a real SQLite file whose schema was pushed, the same path production takes: no migration files, no in-memory database, no driver fake. It builds better-auth on the Drizzle adapter (`createAuth`) and asserts on what the API returns and what the tables store, never on SQL text. Tests of auth behaviour that the adapter does not change stay on better-auth's memory adapter. | `packages/service/src/auth/auth-database.test.ts` | [Migrations](https://orm.drizzle.team/docs/migrations) |
| Every database test starts from empty tables: `reset` from `drizzle-seed` runs in a `beforeEach`. The reset opens its own connection from `TEST_TURSO_DATABASE_URL`, so it can empty no other database; the `test` script points the app's own connection (`TURSO_DATABASE_URL`) at the same file, and the helper throws if the two differ or the URL is not `file:`. | `resetDatabaseBeforeEach` in `packages/service/src/test-support/db-suite.test-utils.ts`, `packages/service` `test` script | [drizzle-seed](https://orm.drizzle.team/docs/seed-overview) |
| The service suite runs one file at a time (`--test-concurrency=1`): its files share the one test database and a reset empties all of it. | `packages/service` `test` script | [Node.js CLI: `--test-concurrency`](https://nodejs.org/api/cli.html#--test-concurrency) |
| The test database is `packages/db/test.db`. Turbo runs `@repo/db#push:test` (a `drizzle-kit push` to that file) before `@repo/service#test`, locally and in CI alike, so the suite needs no server and is never skipped: unlike a Postgres suite there is nothing to provision, so no `skip` gate. | `turbo.json`, `packages/db` `push:test` | [Turborepo: configuring tasks](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks) |
| `pnpm prove <flow>` drives a feature in real Chromium (`playwright`, no test runner) and writes `.evidence/<flow>/` (screenshots, ARIA snapshot, console errors, `result.json`). It is evidence for a PR, not a gate: CI does not run it, and it is not an e2e suite. `pnpm prove --list` is the feature map. | `scripts/prove/` | [Playwright Library](https://playwright.dev/docs/library), [ARIA snapshots](https://playwright.dev/docs/aria-snapshots) |

Drizzle publishes no testing guide. Its [migrations](https://orm.drizzle.team/docs/migrations) page fixes how a schema reaches a database (here, push), so the test database gets its schema the same way. The one thing its docs recommend for test suites is [drizzle-seed](https://orm.drizzle.team/docs/seed-overview), whose `reset` is used above.
