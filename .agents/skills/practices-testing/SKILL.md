---
name: practices-testing
description: How this repo does Testing and the public docs each convention follows (the runner, where tests live and how they reach settings). Use before writing or changing tests or test scripts, so the change follows the current upstream guide.
---

# Testing practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

| Practice | Where | Upstream |
| --- | --- | --- |
| Tests run on Node's built-in runner with `node:assert/strict`. No vitest, jest or runner config. | each workspace's `test` script | [Node.js test runner](https://nodejs.org/api/test.html) |
| A test sits beside its subject as `*.test.ts`, which is how the runner finds it. No module mocks, stubbed globals, fixed sleeps or retries. | `packages/*/src`, `apps/*/src`, `scripts/` | [Node.js test runner](https://nodejs.org/api/test.html) |
| The packages Node runs test on plain `node --test`; the suites that need an alias or a bundler's resolution add `--import tsx`. | `test` scripts | [Node.js: TypeScript](https://nodejs.org/api/typescript.html) |

## Known gap

No suite runs against a database. The sign-in tests build better-auth on its memory adapter, so the Drizzle adapter and the pushed schema are exercised only by CI's `smoke` job, which signs in against a schema-pushed libSQL. A database-backed suite, gated with the runner's `skip` option when its URL is unset, waits on how the local database is provisioned (a libSQL server today).
