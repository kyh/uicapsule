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
| A production push prints its plan first (`push --explain`, a dry run) and applies only after a typed `yes`. | `packages/db` `push:remote` | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push) |
| CI pushes to an empty database, then proves a second push would change nothing. Push has no history to diff, so idempotence is the check. The check is the documented dry run (`explain`), called through the `push` function the package exports from `drizzle-kit/cli`; the page documents the flag, the export rests on the package's own types. | `packages/db/src/check-push.ts`, `.github/workflows/ci.yml` | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push) |
| `drizzle.config.ts` uses `dialect: "turso"` and refuses to load without `TURSO_DATABASE_URL`. | `packages/db/drizzle.config.ts` | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push) |

## Connection

| Practice | Where | Upstream |
| --- | --- | --- |
| The client is `@libsql/client/web` through `drizzle-orm/libsql/web`, the module the guide names for fullstack frameworks like Next, configured by `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. It speaks HTTP only, so local development and CI run a libSQL server (`turso dev`). | `packages/db/src/drizzle-client.ts` | [Connect: Turso](https://orm.drizzle.team/docs/connect-turso) |
| The client is opened on first use (`getDb()`), not at module load: libSQL validates its URL when the client is created, so an import-time client would make every build and test need the variable. Drizzle's docs show a module-level `db`; this rests on that libSQL behaviour. | `packages/db/src/drizzle-client.ts` | [Connect: Turso](https://orm.drizzle.team/docs/connect-turso) |
