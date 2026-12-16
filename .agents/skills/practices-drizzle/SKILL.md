---
name: practices-drizzle
description: How this repo does Drizzle and the public docs each convention follows (the schema flow and the Turso connection). Use before changing the database schema, the drizzle config, the client or the migrations, so the change follows the current upstream guide.
---

# Drizzle practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

## Schema flow

| Practice | Where | Upstream |
| --- | --- | --- |
| **Migrations option 3: generate, then `drizzle-kit migrate`.** The TypeScript schema is the source of truth; `drizzle-kit generate` writes each change as a folder under `packages/db/drizzle/` (`migration.sql` + `snapshot.json`), and `drizzle-kit migrate` runs the folders a database hasn't recorded in `__drizzle_migrations`. Generate, not push, because Drizzle's guide picks it for production and review workflows, and because push has no place for a data move: on SQLite it can only delete rows to add a `NOT NULL` column. | `packages/db/drizzle/`, `pnpm db:generate`, `pnpm db:migrate` | [Migrations](https://orm.drizzle.team/docs/migrations), [drizzle-kit generate](https://orm.drizzle.team/docs/drizzle-kit-generate), [drizzle-kit migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate) |
| A data move (a backfill, a new required column on rows that exist, a renamed enum value) is SQL written into the generated `migration.sql` before any database runs it, marked `-- Hand-edited:`; one the diff doesn't produce at all goes in `drizzle-kit generate --custom`. `snapshot.json` is never edited, and a migration a database has run is never changed. | `packages/db/drizzle/*/migration.sql` | [Custom migrations](https://orm.drizzle.team/docs/kit-custom-migrations) |
| The first migration, `baseline`, is the schema main had when the repo moved off push, hand-edited to `IF NOT EXISTS`, so production (built by push) records it with no change and runs only what follows. Drizzle's own way to adopt migrations on a live database, `pull --init`, writes its migration from the database and so can't record one already in the repo. | `packages/db/drizzle/*_baseline` | [drizzle-kit pull](https://orm.drizzle.team/docs/drizzle-kit-pull) |
| Production migrates only after a typed `yes`, and agents are denied the command. | `packages/db` `migrate:remote` | [drizzle-kit migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate) |
| CI migrates an empty database, then proves the folder is sound (`check`) and matches the schema (`generate --explain` plans nothing), through the `check` and `generate` functions `drizzle-kit/cli` exports. | `packages/db/src/check-migrations.ts`, `.github/workflows/ci.yml` | [drizzle-kit check](https://orm.drizzle.team/docs/drizzle-kit-check), [drizzle-kit generate](https://orm.drizzle.team/docs/drizzle-kit-generate) |
| GitHub collapses `snapshot.json` in review (`linguist-generated`): every SQLite snapshot holds the whole schema, and `migration.sql` is what a reviewer reads. | `.gitattributes` | drizzle-kit's bundled migrations guide (`drizzle-kit skills`) |
| `drizzle.config.ts` uses `dialect: "turso"`, writes migrations to `./drizzle`, and refuses to load without `TURSO_DATABASE_URL`. | `packages/db/drizzle.config.ts` | [drizzle-kit migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate) |

## Connection

| Practice | Where | Upstream |
| --- | --- | --- |
| The client is the default `@libsql/client` through `drizzle-orm/libsql`, configured by `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. It opens `file:` URLs, so local development, tests and CI use a SQLite file with no server and no token; production keeps its `libsql://` URL and token. Not `/web`: Turso's reference says it does not support local file URLs. Next leaves `@libsql/client` external by default, so the build needs no `serverExternalPackages`. | `packages/db/src/drizzle-client.ts`, `.env.example` | [Connect: Turso](https://orm.drizzle.team/docs/connect-turso), [libSQL TS reference](https://docs.turso.tech/sdk/ts/reference), [serverExternalPackages](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages) |
| A relative `file:` URL resolves against the working directory, and every workspace that opens the database (`apps/web`, `packages/db`, `packages/service`) sits two levels down, so `file:../../packages/db/local.db` names one file from each. | `.env.example`, `packages/*/package.json` | [libSQL TS reference](https://docs.turso.tech/sdk/ts/reference) |
| The client is opened on first use (`getDb()`), not at module load: libSQL validates its URL when the client is created, so an import-time client would make every build and test need the variable. Drizzle's docs show a module-level `db`; this rests on that libSQL behaviour. | `packages/db/src/drizzle-client.ts` | [Connect: Turso](https://orm.drizzle.team/docs/connect-turso) |
