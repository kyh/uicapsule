---
name: practices-drizzle
description: How this repo does Drizzle and the public docs each convention follows (the schema flow and the Turso connection). Use before changing the database schema, the drizzle config, the client or the push scripts, so the change follows the current upstream guide.
---

# Drizzle practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

## Schema flow

| Practice | Where | Upstream |
| --- | --- | --- |
| **Migrations option 2: codebase first, push.** The TypeScript schema is the source of truth and `drizzle-kit push` applies it. No migration files exist. | `packages/db/src/drizzle-schema-auth.ts`, `pnpm db:push` | [Migrations](https://orm.drizzle.team/docs/migrations) |
| A production push prints its plan first (`push --explain`, a dry run) and applies only after a typed `yes`. Arguments pass through to both runs: push cannot tell a rename from a drop and a create, and without a TTY it stops with `missing_hints` and prints the `--hints '<json>'` to add (a rename, or a create for a column added beside one). | `packages/db` `push:remote` | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push) |
| CI pushes to an empty database, then proves a second push would change nothing. Push has no history to diff, so idempotence is the check. The check is the documented dry run (`explain`), called through the `push` function the package exports from `drizzle-kit/cli`; the page documents the flag, the export rests on the package's own types. | `packages/db/src/check-push.ts`, `.github/workflows/ci.yml` | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push) |
| `drizzle.config.ts` uses `dialect: "turso"` and refuses to load without `TURSO_DATABASE_URL`. | `packages/db/drizzle.config.ts` | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push) |

## Connection

| Practice | Where | Upstream |
| --- | --- | --- |
| The client is the default `@libsql/client` through `drizzle-orm/libsql`, configured by `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. It opens `file:` URLs, so local development, tests and CI use a SQLite file with no server and no token; production keeps its `libsql://` URL and token. Not `/web`: Turso's reference says it does not support local file URLs. Next leaves `@libsql/client` external by default, so the build needs no `serverExternalPackages`. | `packages/db/src/drizzle-client.ts`, `.env.example` | [Connect: Turso](https://orm.drizzle.team/docs/connect-turso), [libSQL TS reference](https://docs.turso.tech/sdk/ts/reference), [serverExternalPackages](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages) |
| A relative `file:` URL resolves against the working directory, and every workspace that opens the database (`apps/web`, `packages/db`, `packages/service`) sits two levels down, so `file:../../packages/db/local.db` names one file from each. | `.env.example`, `packages/*/package.json` | [libSQL TS reference](https://docs.turso.tech/sdk/ts/reference) |
| The client sets `timeout` (5 s busy timeout), so a write that meets another process's lock on a `file:` database (the server and `scripts/sign-in-code.ts`, two test processes) waits instead of failing with `SQLITE_BUSY`. Remote clients ignore it. It cannot help two interleaved interactive transactions in one process: the local driver is synchronous, so the waiting one blocks the event loop the holder needs, and fails when the timeout ends. Keep such transactions apart in one process (the publish race test takes turns). The option is documented on the package's own `Config` type. | `packages/db/src/drizzle-client.ts` | [libSQL TS reference](https://docs.turso.tech/sdk/ts/reference) |
| The client is opened on first use (`getDb()`), not at module load: libSQL validates its URL when the client is created, so an import-time client would make every build and test need the variable. Drizzle's docs show a module-level `db`; this rests on that libSQL behaviour. | `packages/db/src/drizzle-client.ts` | [Connect: Turso](https://orm.drizzle.team/docs/connect-turso) |
