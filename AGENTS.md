# AGENTS.md

**UICapsule** is a platform that helps AI agents build high-quality, well-designed UI. The repo is a pnpm/Turborepo monorepo with one Next.js 16 app (`apps/web`) that renders the self-contained component packages under `references/`. This is the root instruction file for every coding agent, meant to be _run_, not just read. Claude Code, Codex and the rest all load `AGENTS.md`, here and in the directories that carry their own. Don't add a `CLAUDE.md`: Claude Code then reads that file instead of this one.

## Why UICapsule exists

The tagline is **"Give your agent an eye for design"**. An agent needs two things to build UI well, and everything here supplies one of them:

- **Terminology**: the words that direct it. "Make it feel better" gives an agent nothing to act on; "stagger the list", "rubber-band the drag" and "optically align the icon" do. The skills in `skills/` teach it these words, when each applies and the values to use, so it makes better UI decisions and its output has taste.
- **References**: work it can look at and build from. A reference can be a screenshot, a video or a full working component with source. The components are the gallery in `references/` and what accounts publish; the screenshots and videos are what people save from the extension, the site or their agent.

`/mcp` brings both to any agent, in any project. When you weigh a feature, ask which of the two it improves for the agent on the other end.

To everyone outside this repo, all of it is a **reference**: site, MCP, tool and store copy never calls a thing "a build", a word its readers don't know (building something is fine). It says what the skills help with, not who wrote them (`skills/THIRD_PARTY.md` credits them), and calls the components hand-picked. The database agrees: one `reference` table holds everything an account keeps, each row a `capture` (a saved screenshot, video or link) or a `component` (a working one it published), private or public, and `component_capture` links the two many to many. The code says the same: `references/<slug>` holds the featured components, whose source lives in this repo, and `reference.*` over oRPC (`service/src/reference/`) handles what accounts keep, captures (`ref_<id>`) and components alike. The files a component is uploaded as are its **bundle**. A **build** is only the act of making one: the UICapsule agent's attempts (`service/src/agent-build/`), each a row of `agent_run`, not a reference.

The headline is `siteConfig.tagline`, the one-sentence version `siteConfig.description`, and `/llms.txt` and the home page's Markdown read `lib/agent/site-overview.ts`.

## How we work

The same text in every kyh repo: change it in `kyh/init` first, then copy it out. A stricter rule
elsewhere in this repo wins.

- **Test what you changed, once, as you go.** Run the full `pnpm verify` once, before you push, not
  before each commit. Re-run a passing check only when a later change could affect it. Don't
  benchmark or compare old and new unless asked.
- **Go deeper where a mistake is costly**: a schema change or migration, auth, payments, a release,
  or a bug that is hard to reproduce. Check those as much as they need.
- **Do what was asked.** List other problems you notice at the end, and leave them alone.
- **When a request is unclear, pick a sensible default, say which, and keep going.** Ask first only
  when a wrong guess would be hard to undo.
- **Visual work gets a fresh reviewer.** Before you call it done, have a subagent that hasn't seen
  the work critique screenshots of it. Fix what it finds, in two rounds at most.

## Quickstart (headless)

```sh
pnpm install && pnpm bootstrap --yes   # .env, schema pushed to a local SQLite file
pnpm dev:web                           # http://localhost:3000
```

Bootstrap is idempotent and never prompts with `--yes` (or without a TTY). It writes `.env` only when missing (a copy of `.env.example` with a fresh `BETTER_AUTH_SECRET`), then runs `pnpm db:push`, which creates `packages/db/local.db`. It refuses a `TURSO_DATABASE_URL` that isn't a `file:` URL. No server and no `turso` CLI: the default `@libsql/client` opens the file itself. `pnpm bootstrap --dry-run` prints the steps; by hand they are `cp .env.example .env`, `pnpm db:push`.

- `.env` is **required**: `apps/web`'s `dev` and `build` both run through `dotenv -e ../../.env --`, so a clone without it fails outright.
- `TURSO_AUTH_TOKEN` stays empty locally: a `file:` database takes no token. The relative `file:../../packages/db/local.db` resolves from each workspace that opens it (all sit two levels down).
- **Auth's origin must match the port.** Outside Vercel, better-auth's `baseURL` is `BETTER_AUTH_URL`, else `http://localhost:3000` (`packages/service/src/auth/base-url.ts`), so a fallback to 3001 makes every browser sign-in 403 silently. For another port, set `BETTER_AUTH_URL` to that origin and start Next on the matching port. Vercel uses its deployment origin.
- Run `pnpm index:search` after bootstrap to enable indexed gallery search. Route model calls through Vercel AI Gateway. See `docs/search.md` for configuration and the GitHub Actions sync.
- The gallery itself is entirely public. Only `/auth/*` needs the database, so `pnpm dev:web` alone is enough to work on components, the grid, or the detail page.

Liveness: `curl -s -o /dev/null -w '%{http_code}' localhost:3000/` → `200`.

## Cloud sessions

The same text in every kyh repo: change it in `kyh/init` first, then copy it out.

Start cloud sessions, on this repo alone or in a project thread, on the "kyh" cloud environment; any
other sets nothing up. Its setup script installs dependencies, writes `.env` from each `.env.example`
with fresh secrets, adds the user Postgres runs as (sessions are root) and links the Vercel Blob
stores without a real key. It starts no process: carry on from the quickstart. Whatever else a cloud
session needs goes there, not in a `SessionStart` hook, which project threads never run.

An app with a Vercel Blob store names it in its `.env.example`: `BLOB_STORE_ID` and, commented out,
`VERCEL_PROJECT_ID`, `VERCEL_ORG_ID` and `VERCEL_GIT_REPO_SLUG` (this repo's name). They are ids, not
secrets. The setup script links every app that has all four, so a new store needs those lines and no
change to the environment. Cloud sessions then read and write the live store. The script skips ids
that name another repo, so a new repo made from `kyh/init` never writes to init's store: replace all
four values, or delete the lines. Never add them where this guide's own rules forbid it.

## Login

**There is no seeded user.** Auth exists and works, but nothing in the gallery is gated by it (`/settings`, `/admin`, a profile's owner view and the account procedures are, see Decisions). Sign-in is an emailed six-digit code, never a password (better-auth's `emailOTP`: five minutes, three tries), and the same call signs a new address up, so it is idempotent. Nothing needs an inbox: without `RESEND_API_KEY`, the dev server prints the code it would have emailed. `pnpm exec dotenv -e .env -- node --conditions=react-server scripts/sign-in-code.ts [email]` mints one straight into the database (`getAuth().api.createVerificationOTP`, default `dev@uicapsule.local`) without the server's output:

```sh
curl -s -i -X POST localhost:3000/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' \
  -d "{\"email\":\"dev@uicapsule.local\",\"otp\":\"$(pnpm exec dotenv -e .env -- node --conditions=react-server scripts/sign-in-code.ts)\",\"name\":\"Dev\"}" \
  | grep -iE 'HTTP/|set-cookie'
```

A `200` plus a `better-auth.session_token` cookie means you are signed in: hand that cookie to `curl` or agent-browser. Publishing needs a username: `POST /api/auth/update-user` `{"username":"dev"}` with the cookie. `pnpm set-role <email> admin` makes an account the admin. In the `/auth/login` form, the code `Continue with email` sends lands in `pnpm dev:web`'s log (no `RESEND_API_KEY` locally). Always print the status line, or a 422/429 looks like "auth is broken": better-auth applies a built-in **3 requests / 10s per IP** to any `/sign-in*`, `/sign-up*`, `/change-password*` or `/change-email*` path, which overrides the configured `window: 60, max: 10` (that governs the other `/api/auth/*` routes), and `emailOTP` adds its own 3 per 60s on sending and checking codes. Codes are stored only as a hash (`storeOTP: "hashed"`), so none can be read back from the database: `scripts/sign-in-code.ts` prints the one it mints.

**Testing MCP publishing (the account tools on `/mcp`) needs an OAuth token, not a session.** Register a client, then run authorization code + PKCE with the session cookie:

1. `POST /api/auth/oauth2/register` (3 per 60s per IP) with `{"client_name":"Test","redirect_uris":["http://127.0.0.1:33418/callback"],"token_endpoint_auth_method":"none"}` → `client_id`.
2. `GET /api/auth/oauth2/authorize?response_type=code&client_id=…&redirect_uri=…&code_challenge=…&code_challenge_method=S256&scope=openid%20offline_access&resource=http://localhost:3000/mcp` with the cookie. A first grant lands on `/auth/consent?…&sig=…`; `POST /api/auth/oauth2/consent` `{"accept":true,"oauth_query":"<that query string>"}` returns `{url}` with the `code`.
3. `POST /api/auth/oauth2/token` (form: `grant_type=authorization_code`, `code`, `code_verifier`, `client_id`, `redirect_uri`, `resource`) → a JWT `access_token`; send it as `Authorization: Bearer`.

`resource` must be exactly `MCP_RESOURCE`, or the token's audience won't verify. The upload URLs the tools return point at `/api/upload` and write to the real Blob store once a credential is set, as it always is in a cloud session (the live store); to keep test files out of it, point `VERCEL_BLOB_API_URL` at a local stand-in.

Codes go out through Resend once `RESEND_API_KEY` and `AUTH_EMAIL_FROM` (a verified sender) are both set. Without both, outside production the mail, code included, goes to the server log; in production nothing is sent or logged, the first use of auth warns once, and sending a code is refused with `EMAIL_DISABLED` (`packages/service/src/auth/sign-in-code-email.ts`). Only `sign-in` codes are sent, so no password or verification flow is reachable. A code's sign-in checks the request's origin in the auth hook: better-auth checks it only when a code is asked for, so a foreign page holding a code could otherwise sign its visitor in.

Sign in with Claude turns on once `CLAUDE_CLIENT_ID` and `CLAUDE_CLIENT_SECRET` are set (`packages/service/src/auth/claude-sign-in.ts`): Claude is a `genericOAuth` OpenID provider from Anthropic's discovery document, with its ID token checked against Anthropic's keys and nonce, and a callback without Claude's `iss` refused. When Claude's connector dialog sends a person to `/mcp`'s sign-in with `idp_hint=claude`, the authorize redirect keeps it in the signed query and `/auth/login` opens on Continue with Claude, with Use a different login under it; it never redirects on the hint alone, so the hint cannot loop, and the consent screen still names the client, the host it returns to and the account. Offline, the button reaches `auth.claude.com` and stops: a real sign-in needs a Claude account on the app's test users.

## Verify a change end-to-end

Static gate (CI's `ci` job, plus the build its `smoke` job runs; run before every push):

```sh
pnpm verify           # typecheck · lint · format · knip · test · build
```

`verify` needs `.env` because it runs the production build. It needs no database server: the auth instance and the database client are built on first use, never at import, and the service suite pushes its own SQLite file.

- **Typecheck** covers the app, packages, scripts, and every code-bearing gallery component independently, each preview's default export included. `pnpm typecheck:references <slug>` checks one component. `next typegen` and `wxt prepare` run first, as the turbo `generate` task.
- **Tests** pin what typecheck cannot see: the auth schema and cookies, sign-in, sessions and rate limits on the Drizzle adapter against a pushed `packages/db/test.db` (turbo pushes it first; no server), the RPC Origin guards (`SameSite=Lax` keys on _site_, so the route's own Origin check covers a sibling subdomain or another localhost port), the component filesystem and registry contracts, standalone-component validation, and the agent surfaces. Visual behavior still needs a browser.
- **Build** runs `//#check:references` first: metadata, preview files, manifests and imports. It rejects private workspace imports and paths escaping a component. Do not remove this guard.

Runtime gates, which `verify` structurally cannot see. Both need a running server, and CI's `smoke` job runs both on `next start` against a fresh local SQLite file:

```sh
pnpm smoke                                  # defaults to http://localhost:3000 (SMOKE_URL otherwise)
pnpm check:agent-endpoints                  # defaults to http://localhost:3000; takes a URL
pnpm smoke:mcp                              # MCPJam conformance against /mcp on 2026-07-28 and 2025-11-25
```

`smoke` drives `/`, the first gallery slug's `/ui/<slug>`, `/preview-frame/<slug>` (its sandbox policy) and `/r/<slug>.json`, a code's sign-in from another site refused, then `smoke@uicapsule.local` signed in by a code it mints, `user.me`, the `/mcp` sign-in (below), and sign-out; it needs the database the server uses. `check:agent-endpoints` covers status codes, the security headers, `Content-Type`/`Vary`, JSON-LD, Markdown negotiation, `/sitemap.xml`, `/llms.txt`, `/robots.txt`, `/mcp` and the trust pages: run it after touching `apps/web/src/lib/agent`, `src/proxy.ts`, `next.config.ts` or page metadata.

The `/mcp` sign-in (`scripts/mcp-sign-in.ts`) is what ChatGPT and Claude do: search anonymously, follow an account call's 401 to the OAuth server, register, consent, trade the code for a token, and make the account call with it. It also fails when the endpoints in `apps/openai-plugin/mcp.json` are not the server's. What the hosts themselves do with it is the release skill's "Sign-in in the real hosts".

`smoke:mcp` runs MCPJam's conformance suites (protocol, MCP Apps, Tasks) against `/mcp` on both protocol eras, since hosts speak both, and fails on any failed check or a run MCPJam calls incomplete. The CLI is fetched with `pnpm dlx` at the version `scripts/mcp-conformance.ts` pins. Run it after touching `/mcp`.

`pnpm e2e` drives a feature in Chromium and keeps the evidence:

```sh
pnpm e2e --list         # the feature map: each flow, its route and the files behind it
pnpm e2e gallery-search # or several names, or --all
```

Each flow writes `.evidence/<flow>/`: `before.png`, `after.png`, `a11y.txt`, and `result.json` (words seen, console errors). Touched a feature? Run its flow and cite the evidence in the PR; no flow covers it? Add one to `scripts/e2e/flows.ts`. A flow that needs an account makes its own and deletes it, pass or fail (the OAuth client `connect-agent` registers stays, as `smoke`'s does), so e2e refuses any server but this machine's and any database but a `file:`. No flow may upload a file or file a request: both reach hosted services. Run it with the server's `TURSO_DATABASE_URL`; `PORT` or `SMOKE_URL` names another server, which must be `BETTER_AUTH_URL`'s origin; `sign-in` needs a development one, since production without a mail key refuses to send a code; `E2E_CHROMIUM` a Chromium when Playwright's own is missing. What counts as proof: `practices-development`.

Explore by hand with any browser agent, then turn what you checked into a flow. With [agent-browser](https://github.com/vercel-labs/agent-browser), parallel agents each pass their own `--session <name>`; locate by `snapshot -i` refs or `find role … --name`, never `find text`, which can match a hidden duplicate; menus won't open in a background tab until `agent-browser tab keep live`.

Don't stop at typecheck and tests: exercise the actual flow and observe the result.

## Platform matrix

| Platform        | Dev command          | Agent-verifiable at runtime?                           |
| --------------- | -------------------- | ------------------------------------------------------ |
| Web (Next.js)   | `pnpm dev:web`       | **Yes**: `pnpm e2e`, `pnpm smoke`                      |
| Extension (WXT) | `pnpm dev:extension` | **Yes**: `pnpm e2e extension-capture`, `extension-bar` |

The extension flows build it and load it unpacked; `extension-capture` stops at the save dialog (more: `apps/extension/AGENTS.md`). There is no mobile or desktop target.

## Surface parity

The same text in every kyh repo with more than one way in, up to the list of surfaces: change it in
`kyh/init` first, then copy it out.

- **A capability ships on every surface in the same change.** A surface is a way in to the product:
  an app, a command, a tool, an API, a published package. Adding, renaming or removing something, go
  through the list below and say in the PR what changed on each.
- **Define it once, in the contract**: input, output, permission, errors. A command and a tool for
  the same thing share its name and field names.
- **The words move too**: docs, skills, tool descriptions, `--help`, `/llms.txt`.
- **A gap needs its reason, in the surface's parity test.** The test fails on a capability the
  surface lacks, or has alone, without one. Fix a gap your change caused; report any other.

The surfaces here, the first three each held to `@repo/contract` by a parity test (`git ls-files '*parity.test.ts'`):

- **Web, extension and `/mcp`** call the same `@repo/service` functions. A new `reference.*` procedure decides its tool in the same change (`apps/web/src/lib/agent/mcp-tools.ts`). `mcp-parity.test.ts` beside it names the procedures each tool does.
- **Tools say `ui`** for a reference and a component alike, so one tool can cover both.
- **The site alone**: `/admin`, and in `/settings` the connected apps, private skill tokens and Delete account, since an app acting for the account has no say over them and a token is never pasted into a chat. What else `/settings` shows, the username and agent builds left, `search_ui` answers with `mineOnly`.
- **`/mcp` and the request builder alone**: publishing, since it uploads a bundle an agent made.
- **`/mcp` alone**: `report_issue`, a fault of the server an agent ran into. A person has `/contact`.
- **The extension** only saves references.
- **`apps/openai-plugin`** ships the same `/mcp` and `skills/`, so it needs a new zip and no code.

## Stack

- **Runtime**: pnpm 12, Node 26, TypeScript 7 (versions in `package.json` / `pnpm-workspace.yaml`) · **Build**: Turborepo, Next.js Turbopack, Vite
- **Frontend**: Next.js 16, React 19, Tailwind CSS 4 · **UI**: Base UI, shadcn (`base-vega`), lucide-react, motion
- **API**: oRPC (contract-first), better-auth · **Database**: Turso (libSQL), Drizzle ORM · **Email**: Resend REST API

## Structure

```
apps/
  web/           # Next.js 16 app + the request builder agent — has its own AGENTS.md
  extension/     # Chrome MV3 extension (WXT) — has its own AGENTS.md
  openai-plugin/ # ChatGPT/Codex plugin manifest; its `zip` script packs it with skills/ (`pnpm build:openai-plugin`)
packages/
  contract/      # oRPC contract: zod inputs, outputs, client-safe request schemas
  service/       # oRPC implementation of the contract + better-auth
  db/            # Drizzle ORM + Turso (libSQL)
  ui/            # shadcn-derived components on Base UI
  inspector/     # Inspect bar, element picker, annotations: shared by the extension and web app
  mcp-app/       # MCP App views for /mcp: React built to one inline HTML file
references/         # Gallery components, one workspace package per slug — has its own AGENTS.md
skills/          # The skills /mcp and the plugin zip ship (skills-lock.json pins the third-party ones); .claude/skills links to each
.agents/skills/  # practices-* skills: which upstream practice each convention follows, with the link
```

### Contract-first API

`@repo/contract` is the single source of truth, and client-safe: a feature's zod inputs and the constants clients share live in `<f>-schema.ts` (`reference/reference-schema.ts` holds the upload limits the form, the extension and the service all read), its procedures in `<f>-contract.ts` on `publicBase` / `protectedBase` from `base.ts`, registered in `src/index.ts`. Both bases are plain `oc`, since no procedure declares errors or meta. An output with no zod schema is `.output(type<T>())`, `T` written in the contract: compile-time only.

`@repo/service` implements it with `os = implement(contract)`. Protected: `const authed = os.<f>.use(requireSession); export const <f>Router = { <proc>: authed.<proc>.handler(...) }` (see `user-router.ts`); procedures open to anyone use `os.<f>.use(optionalSession)` (see `reference-router.ts`). Mount in `root-router.ts`; `os.router` fails to compile if a procedure is missing or mistyped. Implementer-level `.use` runs before input validation (anonymous → UNAUTHORIZED); procedure-level `.use` runs after. Feature routers stay plain objects: `os.<f>.router()` re-applies implementer middleware, so it would run twice. `requireSession` looks the session up itself, so `createORPCContext` carries only headers. `@repo/service` never imports Next.

Clients type against `ContractClient` / `RouterInputs` / `RouterOutputs` and import schemas from `@repo/contract`; only server code (the route handlers under `apps/web/src/app/api` (`/api/search` included), `mcp`, `.well-known` and `preview-frame/u/[user]/[slug]`, the `u/` pages, gallery search and its index sync in `apps/web/src/lib/search`, and the request builder in `apps/web/agent`) imports `@repo/service`, and only `@repo/service` imports `@repo/db`. Auth is `getAuth()` and the database `getDb()`, both built on first use, never a module-level instance.

## Rules that matter

- **Follow the upstream guide, and record it.** A convention here follows a tool's own documented practice. The `practices-*` skills (`.agents/skills/`, one per area: development, tooling, drizzle, better-auth, orpc, nextjs, ui, testing) say how this repo does each thing and link the public page it follows; they load when you work in that area. Read the linked page before building, since the link is the source of truth. Adding or changing a convention means adding or changing its row in the same commit. No row without a link.
- **No `any`, no non-null `!`, no `as`.** Lint bans type assertions outright (`as const` and `satisfies` remain): replace one with a zod parse or a guard. Kebab-case filenames. Make illegal states unrepresentable.
- **Lint is a clean gate.** `oxlint.config.ts` extends the ultracite presets (core, react, anti-slop, landmines; next for `apps/web`, plus this repo's own `uicapsule/*` rules in `scripts/lint/uicapsule-plugin.ts`), every rule is an error, warnings fail, and lint is type-aware. Fix the code, not the config; a recurring review finding becomes a rule there, not a sentence here; a `// oxlint-disable-next-line rule -- why` needs its reason, and an unused one fails. Landmines bans prose comments (allowed: lint and TypeScript directives, a single-line `// WARNING:` for a dangerous recurring footgun, TSDoc on exported API), so a decision goes in these docs, not beside the code. It also bans annotated return types on functions with a body: pin a contract with `satisfies`, a typed variable, or a generic argument (`.map<T>(…)`, `useMemo<T>(…)`). Sequential awaits are written without a loop await (`scripts/in-order.ts`, or a recursive async step). All of it applies to `references/*` too, so shipped component source carries none of it. A file no tsconfig includes lints with `error` types: the root `tsconfig.json` covers `scripts/` and the lint config, `scripts/templates/tsconfig.json` the design-system template, `references/tsconfig.json` every build file.
- **Package walls are lint-enforced.** Only `@repo/service` imports `@repo/db`. The extension, `packages/ui`, `packages/inspector`, `packages/mcp-app` and `@repo/contract` import neither `@repo/service` nor `@repo/db`, and `@repo/contract` no Node built-in outside its tests. Gallery components import nothing from `apps/web` or `packages/*` (the build's `check:references` enforces that one).
- **`process.env` is read only in an `env.ts`** (lint-enforced), one per runtime (`git ls-files '*/env.ts'`), where a blank value reads as unset; `packages/service/src/env.ts` parses the service's. A new key goes in the schema, `turbo.json` `globalEnv` and `.env.example` together, or `env.test.ts` fails: turbo's strict env mode strips an undeclared var from a task with no error. `packages/db` reads its own two (`TURSO_*`) and throws `Missing TURSO_DATABASE_URL` on first use. `NEXT_PUBLIC_ASSETS_URL` is the one that bites the app: `next.config.ts` builds `images.remotePatterns` from it, every `meta.json` `cover` key resolves against it, and `apps/web/src/lib/assets.ts` throws at import when it is unset so the failure is loud rather than a page of broken media.
- **Mutations go through oRPC or the better-auth client**, never a Next Server Action (lint-enforced). The better-auth client throws on every failure (set once, where it is created): read one with `authFailureOf` (`apps/web/src/lib/auth-failure.ts`), since the thrown `message` is only the status code.
- **The schema is pushed, never migrated.** `packages/db/src/drizzle-schema-auth.ts` is the source of truth and `drizzle-kit push` applies it; there are no migration files. `pnpm db:push` is the local one. `pnpm db:push-remote` writes production Turso: it prints the plan and waits for a typed `yes`, and agents are denied it. A rename stops it with `missing_hints` and the hints to pass: `pnpm db:push-remote --hints '<json>'`. CI proves a second push is a no-op (`push:check`).
- **Tests use real implementations.** `*.test.ts` beside the subject, on `node:test`, with no module mocks, stubbed globals, fixed sleeps or retries. A function that needs a setting or a `fetch` takes it as an argument (`parseEnv({...})`, `{ send, token }`), so no test edits `process.env`.
- **Scripts live in the root `scripts/`.** One stays in its workspace only when it is a step of that workspace's own command, or runs on its code and packages.
- **Node runs the TypeScript.** Every script and test runs on plain `node` (`node scripts/x.ts`, `node --test`): no tsx, no loader, no build step. Type stripping resolves nothing, so an import names the file: relative and `#/` imports carry `.ts`/`.tsx` (`import/extensions` enforces it everywhere but `references/*` and `scripts/templates`, which ship to consumers extensionless), and syntax must be erasable (no enums, no parameter properties). A package with no `exports` map needs its file path where Node loads it: `next/server.js` in the route tests.
- **`#/` subpath imports, never tsconfig `paths`.** An alias is `"#/*": "./src/*"` in the workspace's `package.json` `imports` (`apps/{web,extension}`, `packages/ui`); code imports `#/lib/foo.ts`, `#/components/x.tsx`. Node, TypeScript, Turbopack, Vite, knip and the shadcn CLI all read that one map. Code in another workspace goes through that package's `exports` (`@repo/ui/components/button`). `#/` needs Node 24.14 / 25.4+ and TypeScript 6.0+ ([Node: subpath imports](https://nodejs.org/api/packages.html#subpath-imports), [shadcn: package imports](https://ui.shadcn.com/docs/package-imports)).
- **JSX stays out of Node-run paths.** Node runs no `.tsx`, so a test imports only `.ts` modules and logic a component needs lives in a `.ts` beside it. Nothing renders a component under test, so there is no vitest; add it, beside `node:test`, only for a test that must. A test of `references/*` source loads it through Vite's `runnerImport` (`scripts/seeded-random.test.ts`), since a component's imports stay extensionless.
- **knip is a gate.** `pnpm knip` (in `verify` and CI) fails on an unused file, export or dependency. Entry-file exports are checked too, so an export only generated code calls carries `@public` in its TSDoc; `packages/ui` and the extension's entry files opt out, `references/*` is not scanned (the app reads it off the filesystem), and the rest of `knip.json` names what knip cannot see.
- **New releases wait a day.** pnpm refuses a version published under 24 hours ago (`minimumReleaseAge`). To take one sooner, list its exact version under `minimumReleaseAgeExclude`; the entry prunes itself.
- **The trust pages describe what the code does.** A change to what the site collects, stores, logs or sends to a third party changes `privacyPage` in the same commit (`apps/web/AGENTS.md` → Agent-readable surfaces).

## Decisions (do not re-litigate)

- **auth + oRPC are kept.** oRPC serves `reference.*`, called by the `/request` form, the feed on `/u/<username>` and the browser extension (with `user.me`), `user.*`, called by `/settings`, and `admin.*`, called by `/admin`. Make them correct; don't propose deleting them.
- **Where a reference goes depends on who saves it, and where it builds on who builds it.** One client flow (`reference.prepare` → `PUT` → `reference.create`, `@repo/contract/reference/save-reference`) everywhere; the server routes it. Every signed-in account's reference, the admin's included, is kept in the account (the database), private until its owner makes it public. The UICapsule agent builds a user's into their account (Blob, never the repo) and an admin's into a pull request on the repo (`agent_run.target`). Only a visitor's is filed as a `request` issue on the repo (its files copied into GitHub's attachment store, the Blob uploads deleted), and the `ready` label builds it into a PR. Featured components, the home page's gallery, live only in the repo; a published one is found on its owner's profile and in search, never in the gallery. Featured captures don't exist yet.
- **Assets live in the `uicapsule-assets` Vercel Blob store.** Covers, illustrations, share stills and the home og video resolve against `NEXT_PUBLIC_ASSETS_URL`; `meta.json`, `cover-media.json` and `home-media.json` store bucket keys, never URLs. At the top: `components/<slug>/` (covers, their stills and what a gallery component loads), `references/<userId>/` (what accounts save and publish), `upstream/<owner>/<repo>/` (backups of other authors' repositories) and `og/` (the home video); put nothing beside them. An installed component keeps loading the address it shipped with, so the folders still at the top from before (`card-stack-1/`, `carousel-3d/`, `emerald-template/`, `formation/`, `illustrations/`, `lookbook-camera/`, `snail-timer/`, `background-pixel-stars/`) stay. Nothing media goes in `apps/web/public`.
- **Blob calls pass no token.** `@vercel/blob` finds it: `BLOB_READ_WRITE_TOKEN`, or in a cloud session a short-lived one for `BLOB_STORE_ID`, where that variable is a placeholder. An explicit `token` would win and break cloud sessions.
- **`/api/search` is a Next route handler, not an oRPC procedure.** It searches what is featured and public, and a signed-in viewer's own private references, which each entry's row decides at query time. It needs the app's gallery taxonomy and the `"use cache"` gallery data, which `@repo/service` cannot import, and takes a screenshot in its body. So it carries its own guards: the oRPC route's Origin check (`isAllowedOrigin`) and an hourly per-client allowance of paid (Gateway) searches (`spendHourlyAllowance`, bucket `search`, shared with MCP `search_ui`; the client is `clientAddress`, the address better-auth's rate limits key on, so `x-vercel-forwarded-for` on Vercel and never a header a caller can set); past it, search answers from local signals instead of failing.
- **Vercel builds on every push, deliberately. Do not add build-skipping.** Both Vercel's "Skip unaffected projects" and an Ignored Build Step / `turbo-ignore` are disabled on the project. Every skip mechanism decides "affected" from the _workspace dependency graph_, and `apps/web` intentionally never depends on `references/*` by name, so they classify every references-only commit as unaffected and silently cancel the deploy. Builds run ~44s, so skipping saves little. If this repo ever gains a second Vercel project, revisit; until then, always build.
- **`turbo.json` declares `globalDependencies: ["references/**", "skills/**", ".claude/skills/**"]`. Do not remove any.** Same root cause: `apps/web` reads `references/*` (and `/mcp` the served skills) from the filesystem and never imports them, so they are absent from turbo's build-input graph. Without the line a references-only commit is a `FULL TURBO` cache hit that serves the _previous_ build, which hides component edits and, when a component's source file was deleted or renamed, fails the Vercel deploy with `ENOENT` on the stale file in the cached Next.js trace.
- **The root `build` task declares `"dependsOn": ["^build"]`. Do not remove it.** Of web's dependencies only `@repo/mcp-app` has a build script, so the chain otherwise runs nothing; it exists for the hash. Turbo hashes a task from its own files plus the hashes of the tasks it depends on, never from its workspace dependencies' files, and `@repo/db` reaches `apps/web` only through `@repo/service`. Web's own `^build` reaches one hop; the root one makes `@repo/service#build` depend on `@repo/db#build`, which is what puts `packages/db` in web's build hash. Don't list `@repo/db` in `apps/web` to fix that instead: nothing there imports it.
- **`dev`/`dev:web` use `turbo run`, not `turbo watch`. Keep it.** `next dev` and the Vite preview server watch their own files. Under `turbo watch`, `globalDependencies` (`references/**`) restarts both on every component edit, which kills preview hot-swaps and blanks frames mid-edit.
- **Settled audit findings. Do not re-raise.**
  - The `[slug]` routes are not a path traversal: a slug reaches the filesystem only after it matches `readComponentIndex`'s own directory listing.
  - `references/*` packages are standalone on purpose; the registry ships each one alone. Do not extract shared helpers across them.
  - `shadcn` is a runtime dependency of `packages/ui` (`theme.css` imports `shadcn/tailwind.css`). Do not move it to devDependencies.
  - Lint hits that are the right code: react-three-fiber mutating materials and typed arrays inside `useFrame` (allocating per frame is the real bug), WebGL's `gl.useProgram` read as a hook, and effect deps added on purpose as re-run triggers. Suppress with a reason; do not rewrite.
  - `set-state-in-effect` in components that drive a timer, GSAP or camera sequence and seed its start state: untangling them moves animation timing, so it waits for visual-regression coverage.

## Commands

```bash
pnpm bootstrap --yes  # First run: .env, schema pushed to packages/db/local.db; idempotent
pnpm dev:web          # Next.js app on :3000, with the preview dev server on :5174
pnpm dev:extension    # WXT dev build of the extension (load-unpacked: apps/extension/.output/chrome-mv3-dev)
pnpm verify           # typecheck · lint · format · knip · test · build (the static gate)
pnpm smoke            # Drive a running server: pages, a code's sign-in, user.me, the /mcp OAuth sign-in, sign-out (CI runs it)
pnpm e2e <flow>     # Drive a feature in Chromium, evidence in .evidence/ (--list, --all)
pnpm check:agent-endpoints  # Runtime check of headers and the agent surfaces (needs a running server)
pnpm smoke:mcp        # MCPJam conformance against /mcp, both protocol eras (CI runs it)
pnpm build            # Build all
pnpm typecheck        # tsrs, after turbo's generate (next typegen, wxt prepare), then scripts and gallery components
pnpm lint             # oxlint (lint:fix to autofix)
pnpm lint --type-check # the same plus type errors: the quick check while editing; run typecheck once on a fresh clone first
pnpm format           # oxfmt --check (format:fix to write)
pnpm knip             # Unused files, exports and dependencies
pnpm test             # node:test: packages, apps, then scripts

pnpm db:push          # Push the Drizzle schema to the local database
pnpm db:push-remote   # Production Turso: prints the plan, asks for a typed yes. Never from an agent
pnpm -F @repo/db push:check   # Fail unless a second push would change nothing
pnpm set-role <email> admin  # Make an account the admin (:remote for production)
pnpm delete-account <email>  # Delete an account by email request (users self-serve in /settings; :remote for production)
pnpm bundle:component <dir> --asset-base <url> --out <dir>  # Build <dir>/preview.tsx to the plain-ESM bundle /preview-frame/u loads, source under source/ (the agent publishes it)

pnpm new:reference <slug>  # Scaffold references/<slug> (--design-system for the template)
pnpm check:references    # Fail if any references/<slug> is not a loadable component
pnpm build:previews   # Bundle every gallery preview into apps/web/public/previews with Vite (build runs it)
pnpm dev:previews     # Vite dev server for previews on :5174 with hot reload (dev:web runs it)
pnpm skills:update    # Bump the skills-lock.json skills (emilkowalski, jakubkrehel, ibelick, una) to upstream HEAD; review the diff
pnpm skills:sync      # Restore skills/ to exactly what skills-lock.json pins
pnpm build:openai-plugin  # Zip apps/openai-plugin/ + the served skills for the ChatGPT/Codex portal (uicapsule-<version>.zip)
pnpm blob put <file> --key <key>  # Upload to the assets Blob store (new keys only; `del <key>…` deletes); works locally and in cloud sessions
pnpm upstream:backup  # Overwrite our Blob copy of every GitHub repository a meta.json names with its latest, once it compiles and, for code we build on, works in a browser; a repository that is gone keeps its copy. CI runs it every 5 days and when a meta.json changes on main
pnpm check:built-on   # Bundle each component built on someone's source and use it in Chromium, after build:previews; CI and the backup run it
pnpm upstream:sync    # Write the code components are built on (`builtOn`) from that copy into their folders; pnpm install runs it
pnpm og:video         # By hand, never in verify: records the home loop and share stills to Blob (apps/web/AGENTS.md)
cd packages/ui && pnpm dlx shadcn@latest add <component>
```

## Map

- `apps/{web,extension,openai-plugin}` · `packages/{contract,service,db,ui,inspector,mcp-app}` · `references/<slug>/`
- `.agents/skills/practices-*` — the upstream practice behind each convention, with its link
- `apps/web/AGENTS.md` (gallery architecture, request builder, agent surfaces), `apps/extension/AGENTS.md`, `references/AGENTS.md` (authoring rules, curation philosophy) — what only matters inside that directory
- `.claude/skills/{new-reference,cover-video,build-references}` — the component lifecycles: idea → scaffold → build → record → PR, and building one request (a `ready` issue, or a user's reference)
- `packages/service/src/auth/auth.ts` — auth config · `packages/service/src/env.ts` — server env · `packages/db/src/drizzle-schema-auth.ts` — the tables
- `scripts/{new-reference,check-references,build-previews}.ts` — the gallery tools
