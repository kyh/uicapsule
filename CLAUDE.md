# Agent Instructions

## Project Overview

**uicapsule** - pnpm monorepo with Turborepo

### Structure

```
apps/
  web/           # Next.js 16 app (main frontend)
  extension/     # Chrome MV3 extension (WXT): capture part of any page as a component request
packages/
  contract/      # oRPC contract: zod inputs, outputs, client-safe request schemas
  service/       # oRPC implementation of the contract + better-auth
  db/            # Drizzle ORM + Turso (libSQL)
  ui/            # shadcn-derived components on Base UI
  inspector/     # Inspect bar, element picker, annotations: shared by the extension and web app
  mcp-app/       # MCP App views for /mcp: React built to one inline HTML file
content/         # Gallery components — one workspace package per slug
```

### Contract-first API

`@repo/contract` is the single source of truth, and client-safe: a feature's zod inputs and the
constants clients share live in `<f>-schema.ts` (`capture/capture-schema.ts` holds the upload
limits the form, the extension and the service all read), its procedures in
`<f>-contract.ts` on `publicBase` / `protectedBase` from `base.ts`, registered in
`src/index.ts`. Both bases are plain `oc`, since no procedure declares errors or meta. An output
with no zod schema is `.output(type<T>())`, `T` written in the contract: compile-time only.
`@repo/service` implements it with `os = implement(contract)` — protected:
`const authed = os.<f>.use(requireSession); export const <f>Router = { <proc>: authed.<proc>.handler(...) }`
(see `user-router.ts`); public procedures implement `os.<f>.<proc>` directly (see
`request-router.ts`). Mount in `root-router.ts`; `os.router` fails to compile if a procedure is
missing or mistyped. Implementer-level `.use` runs before input validation (anonymous →
UNAUTHORIZED); procedure-level `.use` runs after. Feature routers stay plain objects —
`os.<f>.router()` re-applies implementer middleware, so it would run twice. `requireSession`
looks the session up itself, so `createORPCContext` carries only headers and a `featuredChanged`
callback, and public procedures never touch the database. `@repo/service` never imports Next: the
route passes `revalidateFeatured` (`lib/content/content-data.ts`) as that callback, and the
procedures that can change what the gallery features (review, visibility, unpublish) call it, as
do the matching `/mcp` tools. Clients type against `ContractClient` / `RouterInputs` /
`RouterOutputs` and import schemas from `@repo/contract`; only server code (the route handlers
under `apps/web/src/app/api`, `mcp`, `.well-known`, and `preview-frame/u/[user]/[slug]`,
which reads published components through `@repo/service/component/component-store`) imports `@repo/service`. Layout follows oRPC's Hybrid monorepo
recipe.

### Content architecture

Content is filesystem-driven; the web app never depends on content packages by name:

- `apps/web/src/lib/content/content-fs.ts` indexes `content/*/meta.json` and reads source
  only for downloads/registry requests. `content-schema.ts` supplies the shared metadata
  parser and inferred types for the loader and build guard;
  `content-data.ts` wraps it in `"use cache"` server functions (gallery cards, search
  index, shadcn registry). The `"use cache"` + `cacheLife("max")` pairing is intentional,
  not an oversight — content only ever changes on deploy.
- `apps/web/src/lib` is layered: the root (`site-config`, `assets`, `auth-client`) imports
  nothing above it, `lib/content/` builds on the root, and `lib/agent/` builds on both. Nothing
  imports upward, so a new module goes in the lowest layer whose imports it needs.
- The home gallery ships every card in the static shell and filters in the browser
  (`content/gallery.ts`, pure). Only a leaf reading `useSearchParams` suspends; don't wrap
  the grid in that Suspense boundary or hydration remounts every card.
- `partialPrefetching` is on: a default `<Link>` prefetches only its route's shared App
  Shell. Gallery cards are `PrefetchLink` (`components/prefetch-link.tsx`), upgrading to
  `prefetch={true}` on hover/focus/touch; viewport `prefetch={true}` would cost one request
  per visible card.
- **Previews never compile into the Next app.** `scripts/build-previews.ts` (turbo
  `//#build:previews`, which web's build depends on) bundles every `content/<slug>/preview.tsx`
  with Vite 8 (Rolldown, ~3s for every preview; one build, shared chunks, `lib/content/preview-runtime.ts` as the boot wrapper)
  into gitignored `apps/web/public/previews/<slug>/` (`index.js` + one `index.css`). Each slug's
  entry imports a virtual Tailwind stylesheet compiled from `@repo/ui/theme.css`, scanning only
  that slug, and a `generateBundle` step merges every stylesheet a preview's chunks import into
  its `index.css`. Turbopack can't be driven outside `next dev`/`next build`, hence Vite. In
  dev, `pnpm dev:web` runs `//#dev:previews` beside `next dev` (turbo `with`): a Vite dev server
  on `PREVIEW_DEV_ORIGIN` (`:5174`), and the frame route in development serves a shell that loads
  `/@preview/<slug>.js` from it with React Refresh, so edits (and new Tailwind classes, recompiled
  per slug on change) hot-swap inside the sandboxed frame. A `preview.tsx` that exports
  `controls` would break React Refresh's boundary (a non-component export), so in dev the plugin
  appends `previewHotFooter`: the runtime's `hotPreviewModule` keeps `controls` out of the check
  (`window.__getReactRefreshIgnoredExports`) and, through the module's own accept, applies a changed
  export live (current values re-merged, `uicapsule:ready` re-announced). Its root is `apps/web` only so plugin-react
  resolves React; its watcher ignores everything there but `src/lib`, so it never watches what
  `next dev` watches. `@repo/ui/globals.css` no longer scans
  `content/**`, so the site's CSS carries no component classes.
- **`/preview-frame/<slug>` is the trust boundary for published content components.** A static route handler
  returns the shell (`lib/content/preview-shell.ts`) with
  `Content-Security-Policy: sandbox <PREVIEW_SANDBOX>` and no `allow-same-origin`, and the
  embedding iframe carries the same `sandbox`: a preview runs on an opaque origin with no
  cookies and no storage, even when its URL is opened top-level (so `/previews/*` answers
  CORS with `*`, since module scripts from an opaque origin are CORS fetches). The site talks
  to a frame only through `postMessage` (`lib/preview-protocol.ts`: inspect and control
  values in; ready with its controls and inspect boxes out; all zod-parsed), never `contentDocument`.
  A frame never follows the site's light/dark theme: the shell is always `color-scheme: light`
  with the light tokens, and each component paints its own background. Most are built for one
  look, so following the site flipped the frame's tokens under hard-coded colors. A component
  that ships both looks exposes the mode as a control, like any other setting. `NEXT_PUBLIC_PREVIEW_URL` (e.g.
  `https://preview.uicapsule.com`, a domain alias of this same Vercel project) moves frames to
  their own host, and `next.config.ts` redirects every other path on that host to www. A
  separate registrable domain would also keep a flagged user preview off uicapsule.com's
  Safe Browsing reputation; it is the same one env var.
- **Users publish content components to their account** (contract `component/`, service
  `component/`, tables `content_component` and `component_submission` in
  `@repo/db/drizzle-schema-component`): the same thing as a `content/<slug>`, built from a capture
  but hosted rather than committed, so their code never enters the repo. The schema follows
  21st.dev/CodePen: **visibility is the author's** (`private` by default, `public` = its page and
  a listing on `/u/<username>`), and **featuring is the admin's**, a 1:1 `component_submission`
  (`on_review` → `featured` | `rejected` with feedback, plus the cover key the admin sets) that
  only a public component can have; making it private withdraws it. Slug is unique per user.
  Accounts carry a `username` (better-auth `username` plugin, validated by `handleSchema`),
  claimed on `/queue` or at first publish; a component lives at `/u/<username>/<slug>`, its frame
  at `/preview-frame/u/<username>/<slug>` (`componentPreviewFrameSrc`). A private component's
  frame opens only with `?key=` (`preview-key.ts`, an HMAC of its id under the auth secret), which
  `previewUrl` adds for its owner, and is never CDN-cached. Every bundle carries its source under
  `source/` (`source/preview.tsx` required); `/u/<username>/<slug>` lists it.
  - **Bundle contract: plain ESM, React from us.** Any bundler works. `index.js` default-exports
    a component rendered with no props (an optional `controls` export is parsed and fed to it
    like a curated preview's); `index.css` is required (may be empty); other files sit
    in up to four folders, referenced by absolute URL under the `assetBase` the server hands out.
    `COMPONENT_SHARED_MODULES` (react, react-dom, motion and their subpaths) stay external: the shell's
    import map points them at `/previews/_runtime/*`, which `build:previews` builds once
    (`buildComponentRuntime`), with `_runtime/boot.js` (`lib/content/component-boot.ts`) importing the entry
    named in `<meta name="uicapsule-entry">` and handing it to `startPreview`, and `_runtime/base.css`
    (theme + preflight). So a user bundle carries no React and every published frame shares one copy.
  - **Flow**: `component.prepare` / `start_publish` (quota, server-generated build id, `assetBase`) →
    `component.createUpload` / `get_upload_urls` (one signed URL per file not already stored) → `PUT`
    each file → `component.publish` / `publish_component` (checks every file is in Blob, upserts the
    row, marks its capture built). `setVisibility` / `set_component_visibility` and `submit` /
    `submit_component` move it through the states above. Logic lives once in `@repo/service/component/component-publish`; the oRPC router and the MCP route
    are thin wrappers. A signed URL is `/api/upload?token=<grant>.<HMAC>` (`service/src/storage/`,
    shared with captures: `signedUploadUrl`, `upload-token.ts` keyed off the auth secret), pinning pathname, content type and size for 15 minutes; the route
    streams the body with a size cap and `put`s it with `allowOverwrite: false`, so a build is
    immutable (409 on a second write). Uploads pass through our function rather than Blob client
    tokens so a plain `curl` can do it, which caps a file at 4MB (Vercel's body limit). Blob keys
    use the user id, never the username: `components/<userId>/<slug>/<build>/<file>`.
    `component.unpublish` / `unpublish_component` deletes the row, then the slug's whole prefix.
  - **Account deletion** is by email request: `pnpm delete-account <email>` (`:remote` reads
    `.env.production.local`) calls better-auth's `internalAdapter.deleteUser`, whose
    `databaseHooks.user.delete.before` (`service/src/account/account-files.ts`) empties
    `components/<userId>/` and `captures/<userId>/` first, so a failed Blob delete leaves the account
    intact to retry. Rows go by foreign-key cascade. Never delete a user row by hand: its files
    would be orphaned, and the privacy policy promises they are deleted.
  - **MCP account tools (publishing, captures) are on the one `/mcp` server, and only they need
    sign-in.** `/mcp` serves everyone anonymously and lists them to everyone (`app/mcp/publish-tools.ts`
    `PUBLISH_TOOL_NAMES`, `app/mcp/capture-tools.ts` `CAPTURE_TOOL_NAMES`). A request with an
    `Authorization` header, or a `tools/call` naming one of them, goes through the token check instead; so an anonymous client's first publish call
    gets a 401 challenge, which MCP clients answer by running OAuth and retrying (the TS SDK does on
    any request, not only `initialize`), and nothing else ever asks for an account. `/mcp` is an
    OAuth 2.1 resource for that: better-auth's `@better-auth/mcp` plugin
    is the authorization server (dynamic client registration, CIMD client ids via
    `@better-auth/cimd`, PKCE, JWT access tokens from the `jwt` plugin, `/token` disabled in
    favour of `/oauth2/token`), with `/auth/login` → `/auth/consent` as its pages. The route
    verifies tokens with `createMcpProtectedRequestHandler` against the JWKS (audience
    `MCP_RESOURCE`) and answers a missing token with the `WWW-Authenticate` challenge that
    points at `/.well-known/oauth-protected-resource/mcp`; `app/.well-known/[...path]`
    hands every well-known path to `auth.handler`. Issuer and resource come from
    `canonicalOrigin()` (production domain, else branch URL, else `BETTER_AUTH_URL`). The plugin
    tables (`jwks`, `oauth_*`) are in `drizzle-schema-auth.ts`, checked against
    `getAuthTables` by `auth-tables.test.ts`; array and JSON fields are `text({ mode: "json" })`
    because the Drizzle adapter does not serialize them on SQLite. `@better-auth/*` are pinned to
    better-auth's exact version and `@better-auth/core` is overridden to it, or two cores resolve
    and the plugin types break.
  - The frame route reads Turso on every request and lets the CDN cache a hit for 60s; a miss is
    never cached, so a fresh publish shows at once. `renderComponentShell` adds `script-src <shell
    origin> <bundle origin> <inline hashes>` to the sandbox CSP, so a published bundle can't load
    code from anywhere else. `pnpm publish:component` is the same flow over oRPC for a person with a
    session token (better-auth `bearer`, admitted by `/api/orpc`'s Origin guard because it sends no
    Origin). Not done yet: revoking an app, and cleanup of builds uploaded but never published.
  - **Read side.** `@repo/service/component/component-showcase` is the public view: featured
    components (merged into the gallery cards and search by `content-data.ts`, cached
    `"minutes"` and empty when the database can't be reached, so a build without one still
    prerenders), a profile's public components and one public component with its source keys.
    Pages under `app/(main)/(app)/u/` read it directly, like the frame route reads the store.
- **Captures feed two build queues** (contract `capture/`, service `capture/`, tables `capture`,
  `capture_build`, `anonymous_write` in `@repo/db/drizzle-schema-capture`). A capture is a
  screenshot or recording, a name, notes, links and, from the extension, the page and element.
  Signed out (the `/request` form, the extension), it goes to the **public queue**, which only the
  admin sees (`/admin`), with the credit the visitor gives; signed in, to the account's **private
  queue** (`/queue`), and an account never requests: it builds. `capture.prepare` (anonymous: 5 an
  hour per keyed IP hash, `anonymous-limit.ts`; account: quota) → `PUT` each signed URL → `create`
  (honeypot `website`; checks every named file is in Blob under `captures/<userId|anonymous>/<id>/`).
  A capture needs a file or a reference link. Blob is public, so a file URL is unguessable rather
  than protected. `capture_build` (1:1, `queued` | `building` | `built` | `failed` | `declined`,
  builder `agent` | `owner`) is where it stands. Logic lives once in
  `@repo/service/capture/capture-service`; the oRPC router and the MCP tools
  (`list_captures` / `get_capture` / `delete_capture`) are thin wrappers.
- **The request builder builds both queues** (`@repo/service/build/agent-build`). The admin's
  Accept on a public capture, or an owner's Build on a private one (3 a month,
  `AGENT_BUILDS_PER_MONTH`, a username required), POSTs `/eve/v1/session` (`agent-session.ts`,
  Vercel OIDC on Vercel) and binds the session id to the `capture_build` row. The agent's tools
  (`get-capture`, `start-publish`, `get-upload-urls`, `publish-build`, `report-build`) act only on
  the capture bound to their own session. A public capture becomes a pull request against this
  repo, as the issue flow did; a private one is published into its owner's account, private, and
  its owner takes it from there. An owner can always build with their own agent over MCP instead.
  `pnpm set-role <email> admin` (`:remote` for production) makes an admin (better-auth `admin`
  plugin, checked by `requireAdmin`).
- **Preview controls.** A `preview.tsx` may export `controls` beside its default `Preview`: an
  `as const` literal mapping prop name → descriptor (`number` with `min`/`max`/`step?`,
  `boolean`, `select` with `options` of strings or `{ value, label }`, `color` as hex, `text`
  with `placeholder?`; every one has `default`, `label?` and `group?`). A preview with more
  than eight controls sorts them into a few named groups (the panel renders a collapsible header
  per group); groups are all-or-none and each is declared as one contiguous run. `Preview` then receives one prop
  per key, typed by hand since content can't import `@repo/*` or the app. Each prop is optional
  and defaults to `controls.<key>.default` (`({ hue = controls.hue.default }: Partial<PreviewProps>)`),
  because `preview.tsx` ships in the registry item and zip where nothing injects values.
  `typecheck:content` holds it to `ControlValues<typeof controls>` and to rendering with no
  props, each select default to its options and each color default to `#…`
  (`lib/preview-controls.ts`); `build:previews` loads every `controls` export through Vite's SSR
  runner and fails on any `previewControlsSchema` rejects (strict objects, so a misspelled
  field fails too; `key`, `ref` and `Object.prototype` names are not control names), or on a
  preview that can't load in Node, naming the slug: browser globals at module scope would crash
  a registry install's server render too. Every component exposes its knobs
  and any demo harness (variant, mode or preset pickers, sample-data toggles, speeds) as controls,
  never as in-frame UI; the frame keeps only the component's own interaction (a toggle's on/off
  when the toggle is the component, a timer's running state). Design systems expose their
  settings (mode, accent, density…) the same way. The generated entry passes
  the module namespace to `startPreview`, which parses `controls` (throws on an invalid one),
  renders `Preview` from an external store so a value change never remounts it, announces the
  controls in `uicapsule:ready`, and folds each `uicapsule:props` in with `mergeControlValues`
  (clamped, option-checked, hex-checked; unknown keys dropped). Without `controls` a preview
  stays zero-prop.
- `/r/<slug>.json` serves the shadcn registry item. The docked code panel uses
  `/api/content/<slug>`; its viewer loads on demand.
- `/ui/<slug>` is a docked workspace (`_components/component-workspace.tsx`): component list,
  preview + toolbar, code panel, info panel. Switching components is client state +
  `history.pushState`, so the iframe swaps without a route remount. Every panel starts collapsed; sizes and open state live in
  `localStorage` (`panel-layout.ts`, a `useSyncExternalStore` store); an inline script applies
  them to CSS vars before first paint, so the server HTML stays default and hydration never
  mismatches. Drag a panel past half its minimum to collapse it. Open/close animates the grid
  track (300ms, `cubic-bezier(0.23,1,0.32,1)`) while content keeps its `--*-size` width, and
  `data-dragging` turns transitions off so a drag tracks the pointer 1:1. Copy buttons are
  `@repo/ui` `CopyButton` (which `CodeBlockCopyButton` wraps), so the icon swap stays the same everywhere.
- Content packages exist as workspace packages only so pnpm installs their deps in
  isolation and the registry can report per-component dependencies.
- **Design systems** (element tag `design-systems`) are the one templated kind:
  `pnpm new:content <slug> --design-system` copies `scripts/templates/design-system/` (a
  starter showcase + component set, scoped to `.ds-<slug>`). Each entry then owns its whole
  page, modeled on design.how/systems: header, "In use" demo product screens, foundations
  shown the system's own way (tokens with contrast, type, radius, elevation, live motion,
  anti-slop rules), and components grouped by category with domain-specific ones. Keep that
  section order so entries compare side by side; everything else, chrome included, is the
  system's. Template edits reach only systems scaffolded afterwards. Like `pages`, the gallery card shows a badge
  (`elementBadge` in `content-categories.ts`) instead of an index number. Its cover is a 12–15s trailer
  of the real page, not a scroll, with no overlay text and a camera grammar and re-skin no other
  system's trailer uses: `cover-video` skill, `trailer/shots/<slug>.js`.
- `meta.json` carries provenance: `addedAt` (required, stamped by `new:content`, drives
  gallery order newest-first), `inspiredBy` (where the idea came from), `requestedBy`
  (who asked for it). Keep `inspiredBy` and `requestedBy` honest — they render on the detail page.

### Captures

`/request` is the capture form: signed out it files to the public build queue with credit fields,
signed in to the account's own queue (`capture.prepare` → `PUT` → `capture.create`, the same calls
the extension makes). Nothing goes to GitHub until the admin accepts a capture and the agent opens
a pull request.

**Browser extension** (`apps/extension`, WXT, scaffolded from kyh/init's) works like Pond's
(raphaelsalaja/pond) with Mesurer's inspect bar: the toolbar icon toggles a bar at the bottom of
the page, as do the keyboard commands (⌥⇧R, ⌥⇧V) and the right-click menu, which adds "Save
this image/video". Each runs `entrypoints/overlay.ts` in the tab (`lib/overlay/`, React in an
open shadow root so no page CSS leaks either way; open because a closed root hides the focused
field from window key listeners). The bar's UI lives in `packages/inspector` (`@repo/inspector`,
plain CSS scoped under `.uic-inspector` so it works in a shadow root or the web app; subpath
exports, no barrel), shared with the web app: Capture (Inspect: hover highlights, click snaps, drag
draws a box, handles move or resize it; Visible area) and Annotate (Select, Arrow, Pen, Text, with
undo). Save hides the bar's chrome, screenshots the selection grown to fit the annotations, then
a save dialog over the page, then a toast. The background crops `captureVisibleTab` to the box; files cross to it as base64
(`lib/encoding.ts`) and it saves a capture (`capture.prepare` → `PUT` → `capture.create`) with
`source` (page URL, element selector, scrubbed HTML). Selector and HTML exist only for a snapped,
unadjusted box. The extension has no auth of its own: its oRPC calls send `credentials: "include"`,
so the session cookie from signing in on the site rides along (Chrome treats a request to a host the
extension holds permission for as same-site, so `SameSite=Lax` doesn't stop it). The dialog asks the
background for `user.me` when it opens and asks again on window focus. Signed out, it still saves,
to the public queue, and shows the credit fields and a sign-in link. Settings
(service URL, attach video, include HTML, the optional `<all_urls>` grant video downloads need)
live on the options page. A picked `<video>` (or the only video inside the picked
element) is attached as its file when it is ≤4MB and an allowed type; otherwise the page records a
6s clip via `captureStream` + `MediaRecorder`; if that is refused (cross-origin without CORS, DRM)
the video URL goes under references. `/api/orpc`'s Origin guard (`lib/request-origin.ts`) admits
only the extension origins in `EXTENSION_ORIGINS`; signed upload URLs need no Origin check. The dev build pins its ID
(`gndnanbepebpjjifhogmdlabbpddfgml`) with the public `key` in `wxt.config.ts`; `pnpm -F
@repo/extension zip` (`--mode store`) drops it, so the Web Store ID must be added to
`EXTENSION_ORIGINS` too.

Triage is manual. On `/admin`, Accept starts the **request builder** on a public capture and
Decline closes it. On GitHub, `kyh` labelling an issue `ready` starts it too (filed with
`.github/ISSUE_TEMPLATE/component-request.yml`, or by hand). The builder is an eve agent in `apps/web/agent` that `withEve` (next.config.ts)
serves beside the site at `/eve/v1/*` and `eve build` builds before `next build`; `next dev`
boots it too. Capture sessions start over HTTP from `@repo/service/build/agent-session` (see "The
request builder builds both queues"). Its GitHub channel (`channels/github.ts`, a
self-managed GitHub App: `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`,
`GITHUB_APP_SLUG`) starts an issue session only when `kyh` labels an issue that then carries
`ready` and not `building`, and continues one only on `kyh`'s `@<slug>` comments (both matched by
user id, `lib/github-trigger.ts`); anyone else's label or mention is ignored. The hook sees the
issue, not which label the event added, so the label set stands in for it. The
session runs the `build-captures` skill (its "Running as the eve agent" section) in a Vercel Sandbox (`sandbox.ts`: eve's default image plus Node 24, pnpm,
ffmpeg, jq, python3, agent-browser, the Vercel CLI and eve-code's `gh` (`installCodeTooling`),
8 vCPUs; `VERCEL_EVE_GIT_SANDBOX_IMAGE` 404s on Vercel at eve 1.5.0). Its skills are every
`.claude/skills/*` directory, which `scripts/sync-agent-skills.ts` copies into the gitignored
`apps/web/agent/skills/` before `eve build` and `next dev`, because eve's discovery rejects
symlinked skill directories; a new skill reaches the agent on the next build. The channel checks
the repo out (detached, depth 1) before every turn and its firewall rule carries `git`; that
checkout also resets the firewall, so `gh`'s API grant comes from
`tools/refresh-github-access.ts`, which mints a token scoped to this repo from the App at the
start of each turn, so it never enters the sandbox; installation tokens last an hour, hence a
tool rather than setup. The agent ends a build with `report-build`, which records the pull request or
the failure on the capture. The `git`
extension is not mounted: its `pr` skill opens drafts. Agent PRs carry three variants behind a
`variant` control, each with a video: `tools/attach-video.ts` reads the mp4 from the sandbox and
posts it to GitHub's user-attachments store with `GITHUB_ISSUES_TOKEN`
(`@repo/service/github/github-upload`, without `server-only`, which would throw outside Next), so that token never enters the sandbox either. Local runs keep the GIF
on `kyh/pr-preview-assets`.
`BLOB_READ_WRITE_TOKEN` does enter the sandbox, because `vercel blob put` and `og:video` need
it. `EVE_BASE_URL` in the sandbox stops its own `next dev` from booting a nested agent. CI builds
with `--skip-sandbox-prewarm` (no Vercel credentials); only Vercel builds prepare the sandbox
snapshot. The skill still drains the queue locally.

### Agent-readable surfaces

`apps/web/src/lib/agent/` is the machine-readable layer, and it is deliberately pure — no
Next imports, no filesystem — so it can be unit-tested without a runtime. The routes and
`src/proxy.ts` only feed it data.

- **One source per page.** `site-pages.ts` holds the prose for `/about`, `/install`, `/install/mcp`,
  `/install/extension`, `/contact`, `/privacy` and `/terms`; the JSX page and the Markdown
  representation both render from it. The `/install/*` pages are `InstallGuide`s
  (`mcpGuide`, `extensionGuide`): `install/_components/install-guide.tsx` lays the fields out by
  hand and `installPage` derives the Markdown blocks from the same fields.
  Never edit the copy in only one of the two. Copy carries `**bold**`, `` `code` `` and
  `[label](href)` inline markup, read by the one tokenizer in `inline-markup.ts`.
- **The Privacy Policy and Terms of Use follow General Legal's templates**, adapted so every
  sentence is true of this code. A change to what the site collects, stores, logs, or sends
  to a third party (a new analytics event, processor, cookie or form field) changes
  `privacyPage` in the same commit.
- **Markdown content negotiation** (acceptmarkdown.com): `src/proxy.ts` parses `Accept` and
  rewrites Markdown-preferring requests to `/api/markdown/*`. `/<path>.md` (and `/index.md`
  for the home page) serves the same thing without an `Accept` header. The proxy's matcher
  (`has` on `Accept`) only invokes it for `.md` URLs or an `Accept` naming markdown, so
  plain HTML views never pay for it. Pages advertise their `.md` sibling with a head
  `<link rel="alternate" type="text/markdown">` (`canonicalAlternates`), not a `Link`
  header. `406` is reserved for an `Accept` that mentions markdown yet accepts neither
  representation (`text/markdown;q=0`); one naming neither type never reaches the proxy
  and gets HTML, as RFC 9110 permits.
- **`Vary: Accept` comes only from the proxy**, on the responses it negotiates (Markdown
  rewrites, `.md`, 406). It cannot reach prerendered HTML pages: Next replays a
  prerender's stored headers on send and `vary` is one of them. Harmless, because the
  proxy rewrites Markdown to a different route before any cache lookup. Retest on a Next
  upgrade.
- **The homepage's text layer** (`_components/gallery-outline.tsx`) is `sr-only` and
  outside any `<Suspense>` on purpose: the grid is covers and hover states, which reads as
  an empty page without JavaScript, and only unsuspended cached data lands in the static
  shell. Anything added to it costs roughly 2.5× its size in HTML, because a server
  component's markup is duplicated in the RSC flight payload.
- **`/mcp` has two jobs**, and copy that describes it (server instructions, `server.json`,
  README, install prompt, `/install/mcp`, `/llms.txt`, about page) names both: **skills** help an agent build
  better UI in any project, and **tools** serve this gallery's components as templates. A new
  skill belongs only if it serves the first job; a new tool only if it serves the second.
  Publishing your own component and building your captures are neither: their tools are the one
  part that needs sign-in (see Content architecture), and copy says so wherever it says "no account".
  It is a stateless Streamable HTTP MCP server with two read-only gallery tools,
  `search_components` and `get_component`: oRPC procedures in the route, registered by
  `@orpc/mcp`'s `McpRegistrar` on a fresh `McpServer` per request (`createMcpHandler` from
  `@modelcontextprotocol/server`). They stay out of `@repo/contract`: no client calls them
  over RPC. A tool's name is its router key, its title and hints are `mcp.tool` meta, a
  thrown `ORPCError` is a tool error. Ranking and payload shapes live in
  `lib/agent/mcp-catalog.ts`; the route only wires them to `content-data`. `search_components` is also an MCP App
  (`io.modelcontextprotocol/ui`): its `_meta.ui` points at `ui://uicapsule/gallery-v1.html`, a
  single-file React view built by `@repo/mcp-app` (Vite + `vite-plugin-singlefile`, imported by the
  route as a string) that renders the result's `structuredContent` (`gallery-schema.ts`, the one
  shape server and view share) as the site's gallery, with CSP allowing only the asset origin; bump
  the URI's version on a breaking change. It also serves skills over MCP's skills extension
  (`io.modelcontextprotocol/skills`, SEP-2640): `skills/list`/`skills/get` and a `skill://`
  resource per file. They are the vendored `emilkowalski/skills` and `jakubkrehel/skills`
  entries named in `REPO_SKILLS` (`lib/agent/mcp-skills.ts`), read at runtime from
  `.claude/skills/` by `lib/content/skills-fs.ts`, so dev agents and MCP clients load the same
  single copy; the rest of `.claude/skills` (first-party workflow skills, other third-party) is
  never served. How to use uicapsule itself lives in the server instructions
  (`serverInstructions`), not a skill. The one exception is the ChatGPT plugin package in `plugins/uicapsule/` (zipped whole and
  uploaded to OpenAI's plugin portal, which requires a skill): its `uicapsule` skill restates
  `serverInstructions`, so change both together. The portal verifies the domain through
  `/.well-known/openai-apps-challenge`, which serves the `OPENAI_APPS_CHALLENGE` env var. The served skills are pinned in `skills-lock.json` by Vercel's `skills` CLI and kept byte-identical to
  upstream (oxfmt ignores them); provenance and the update recipe are in
  `.claude/skills/THIRD_PARTY.md`. It ships with each
  deploy, so there is no npm package to publish or version. `server.json` is its MCP Registry
  entry (`com.uicapsule/components`, DNS-verified); republish with `mcp-publisher publish` only
  when that metadata changes (bump `version` first; the registry rejects a republished one). The
  login token expires, so a 401 means log in again with the DNS key, which lives outside the repo
  at `~/.config/uicapsule/mcp-registry-ed25519.pem` on the maintainer's machine:
  `mcp-publisher login dns --domain uicapsule.com --private-key "$(openssl pkey -in <pem> -outform DER | tail -c 32 | xxd -p -c 64)"`.
- Runtime gate: `pnpm check:agent-endpoints` against a running server. `pnpm verify`
  cannot see status codes or headers.

### Tech Stack

- **Runtime**: pnpm 12, Node 24, TypeScript 7 (versions in package.json / pnpm-workspace.yaml)
- **Frontend**: Next.js 16, React 19, Tailwind CSS 4
- **API**: oRPC, better-auth
- **Database**: Turso (libSQL), Drizzle ORM
- **UI**: Base UI, shadcn, lucide-react, motion

## Agent-driven development

`AGENTS.md` is the runnable guide — read it before touching anything. The essentials:

- **Provision**: `pnpm install && pnpm bootstrap --yes` (`.env` from `.env.example`, local
  Turso via `turso dev`, `pnpm db:push`; idempotent, local URLs only) → `pnpm dev:web`.
- **Auth's origin must match the port.** Outside Vercel, `packages/service/src/auth/auth.ts`
  takes its `baseURL` from `BETTER_AUTH_URL`, else `http://localhost:3000`, so a fallback to
  3001 makes every browser sign-in 403 silently. For another port, set `BETTER_AUTH_URL` to it.
- **No seeded login, and no passwords.** Nothing in the gallery is authed. Sign-in is an
  emailed code (better-auth `emailOTP`) that signs a new address up too; `pnpm sign-in-code`
  mints one without an inbox (see `AGENTS.md` → Login).
- **Verify**: `pnpm verify` for the static gate, `pnpm smoke` (pages, a code's sign-in,
  `user.me`) and `pnpm check:agent-endpoints` for the machine-readable surfaces (both need a
  running server; CI's `smoke` job runs both on `next start`), then drive the running app with
  `agent-browser` — `/`, `/ui/<slug>`, `/preview-frame/<slug>`, `/r/<slug>.json`. The
  extension is driven through Playwright's `--load-extension` (`AGENTS.md` → Platform matrix).

## Common Commands

```bash
pnpm bootstrap --yes  # First run: .env, local Turso (detached), schema — idempotent
pnpm dev:web          # Next.js app on :3000 (the one you want)
pnpm dev:extension    # WXT dev build of the extension (load-unpacked: apps/extension/.output/chrome-mv3)
pnpm -F db db         # Local Turso (turso dev) on :8080 — its own shell; `pnpm dev` does NOT start it
pnpm verify           # typecheck + lint + format + test + build (the full gate)
pnpm build            # Build all
pnpm typecheck        # Type check all
pnpm lint             # Lint all
pnpm lint:fix         # Lint + fix
pnpm format           # Check formatting
pnpm format:fix       # Fix formatting
pnpm db:push          # Push local db schema
pnpm db:push-remote   # Push to production Turso
pnpm delete-account <email>  # Delete an account, its rows and its Blob files (:remote for production)
pnpm new:content <slug>  # Scaffold a new content component in content/ (--design-system for the template)
pnpm check:content    # Fail if any content/<slug> is not a loadable component
pnpm build:previews   # Bundle every content preview into apps/web/public/previews with Vite (build runs it)
pnpm dev:previews     # Vite dev server for previews on :5174 with hot reload (dev:web runs it)
pnpm publish:component <dir> --slug <s> --name <n>  # Build <dir>/preview.tsx to the plain-ESM contract with Vite and publish it (UICAPSULE_TOKEN, UICAPSULE_URL; --username once; --out to only build)
pnpm test             # node:test — auth + RPC transport guards + the agent-surface tests
pnpm smoke            # Drive a running server: pages, a code's sign-in, user.me, sign-out (CI runs it)
pnpm check:agent-endpoints  # Runtime check of the agent surfaces (needs a running server)
pnpm skills:update    # Bump the skills-lock.json skills (emilkowalski, jakubkrehel) to upstream HEAD; review the diff
pnpm skills:sync      # Restore .claude/skills to exactly what skills-lock.json pins
pnpm og:video         # By hand, never in verify: home loop (scripts/og-video/scene.html → Blob og/og.<date>.mp4 + poster, keys in home-media.json) + cover-media.json and Blob stills (<cover key>.jpg) for /ui/<slug>; prints a per-slug `vercel blob del` for recorded covers it superseded
```

## Verification Contract

`pnpm verify` runs typecheck, lint, formatting, tests, and build. Every step must pass.
CI runs it on every push and pull request.

Lint is a clean gate: `oxlint.config.ts` extends the ultracite presets (core, react, next,
anti-slop, landmines) and every rule is an error. Fix the code, don't add config overrides; a
`// oxlint-disable-next-line rule -- why` needs a stated reason. Landmines applies to `content/*`
too, so shipped component source carries none of it either:

- **No prose comments.** Allowed are directives, TSDoc on exported API, and a single-line
  `// WARNING:` for a dangerous recurring footgun. Rationale goes in this file, `AGENTS.md` or
  the PR, never beside the code.
- **No annotated return types** on functions with a body. Pin a contract with `satisfies`, a
  typed variable, or a generic argument (`.map<T>(…)`, `useMemo<T>(…)`); a mutable object with
  `null` fields needs the typed variable, since `satisfies` keeps the literal `null`.
- **Tests** are `*.test.ts` beside their subject, with no module mocks, stubbed globals, fixed
  sleeps or retries.
- No rule is turned off, and lint is type-aware (`options.typeAware`, run by the
  `oxlint-tsgolint` devDependency); the config only scopes `next` to `apps/web` and lets
  `node:test`'s `describe`/`it` float. Sequential awaits are written without a loop await
  (`scripts/in-order.ts`, or a recursive async step), and a type assertion is replaced by a zod
  parse or a guard rather than justified in a `// SAFETY:` comment.
- Every file is typed: the root `tsconfig.json` covers `scripts/` and the lint config,
  `scripts/templates/tsconfig.json` the design-system template, and `content/tsconfig.json`
  gives each content file the content settings the linter reads.

Typecheck covers the app, shared packages, scripts, and every code-bearing content package
independently. Content remains excluded from the app's TypeScript project because independent
checks preserve its distribution boundary. Use `pnpm typecheck:content <slug>` for one package.

Tests cover the auth schema/cookies/reset, the RPC Origin guards, the content
filesystem/registry contracts, standalone-content validation, and the agent surfaces in
`apps/web/src/lib/agent/*.test.ts`. They pin things typecheck cannot see, notably
`/api/orpc`'s cross-origin defense: `SameSite=Lax` keys on _site_, so it stops a cross-SITE
POST only, and the route's own Origin check covers the same-site cross-origin case (a sibling
subdomain, another localhost port). Keep tests that pin observable behavior; check visual
changes in the browser. Status codes and response headers are outside the static gate
entirely — that is what `pnpm check:agent-endpoints` is for. `verify` reads `.env` because
`build` does, but it needs no running database.

The build's `check:content` guard validates metadata, preview files, manifests, and imports.
It rejects private workspace dependencies and paths escaping a component directory. Do not
remove it. Scaffold with `pnpm new:content`; finish a component or remove its directory.

Sign-in codes go out through Resend. Configure `RESEND_API_KEY` and `AUTH_EMAIL_FROM` with a
verified sender to enable them. Without both, outside production (`NODE_ENV !== "production"`)
the mail, code included, goes to the server log instead, so local dev can follow it; in
production nothing is sent or logged (a live code in the logs would hand the account to anyone
who reads them), boot warns once, and sending a code is refused with `EMAIL_DISABLED`
(`packages/service/src/auth/sign-in-code-email.ts`). Only `sign-in` codes are sent: the
plugin's other code types send nothing, so no password or verification flow is reachable.
Provider failures are logged. Codes expire after five minutes and allow three tries. A code's
sign-in checks the request's origin in the auth hook: better-auth checks it only when a code is
asked for, so a foreign page holding a code could sign its visitor in.

## Decisions (do not re-litigate)

- **auth + oRPC are kept.** oRPC serves `capture.*`, called by the `/request` form, `/queue` and
  the browser extension (with `user.me`), `component.*`, called by `/queue` and
  `pnpm publish:component`, and `admin.*`, called by `/admin`. Make them correct; don't propose
  deleting them.
- **Two ways in, one builder.** Visitors' captures live in the database's public build queue, so
  nothing a visitor files is public until it is accepted, and the request path needs no GitHub
  token. Issues stay as the owner's own intake (an idea filed by hand, or the template), started
  by the `ready` label. Both end as the same agent's pull request; don't route visitor captures
  through issues.
- **Assets live in the `uicapsule-assets` Vercel Blob store.** Covers, illustrations, share
  stills and the home og video resolve against `NEXT_PUBLIC_ASSETS_URL`; `meta.json`,
  `cover-media.json` and `home-media.json` store bucket keys, never URLs. Nothing media goes in
  `apps/web/public`.
- **Vercel builds on every push — deliberately. Do not add build-skipping.** Both Vercel's
  "Skip unaffected projects" and an Ignored Build Step / `turbo-ignore` are disabled on the
  project. Every skip mechanism decides "affected" from the _workspace dependency graph_, and
  `apps/web` intentionally never depends on `content/*` by name (see Content architecture), so
  they classify every content-only commit as unaffected and silently cancel the deploy. That
  ate four real deploys before it was caught. The optimization also isn't worth it: builds run
  ~44s and 39 of the last 40 commits genuinely needed one. If this repo ever gains a second
  Vercel project, revisit — until then, always build.
- **`turbo.json` declares `globalDependencies: ["content/**", ".claude/skills/**"]` — do not
  remove either.** `/mcp` reads served skills from `.claude/skills` the same way, so the same
  stale-replay applies to a skills-only commit. Same
  root cause as the Vercel note above: `apps/web` reads `content/*` from the filesystem and
  never imports it, so it is absent from turbo's build-input graph. Without this line a
  content-only commit is a `FULL TURBO` cache hit that serves the _previous_ build — which
  both hides content edits and, when a content source file was deleted/renamed, fails the
  Vercel deploy with `ENOENT` on the stale file in the cached Next.js trace (killed the
  merge of #86 once). The line makes any content change invalidate the web build.
- **The root `build` task declares `"dependsOn": ["^build"]` — do not remove it.** Only
  `apps/web` has a build script, so the dependency builds it chains run nothing; the chain
  exists for the hash. Turbo hashes a task from its own files plus the hashes of the tasks it
  depends on, never from its workspace dependencies' files, and `@repo/db` reaches `apps/web`
  only through `@repo/service`. Web's own `^build` (`apps/web/turbo.json`) reaches one hop;
  the root one makes `@repo/service#build` depend on `@repo/db#build`, which is what puts
  `packages/db` in web's build hash. Without it a `packages/db`-only commit is the same stale
  `FULL TURBO` replay as a content-only one. Don't list `@repo/db` in `apps/web` to fix that
  instead: nothing there imports it.
- **`dev`/`dev:web` use `turbo run`, not `turbo watch` — keep it.** `next dev` and the Vite
  preview server watch their own files. Under `turbo watch`, `globalDependencies` (`content/**`)
  restarts both on every content edit, which kills preview hot-swaps and blanks frames mid-edit.
- Settled audit findings that should not be re-raised live in the pinned issue #84.

## Content Curation Philosophy

Applies to anything touching `content/` — new components, PR reviews, cover
choreography, gallery copy. In priority order:

1. **Import from outside the web.** The best entries translate interactions the web
   doesn't have: hardware (fingerprint ripple, shutter), OS motion (dynamic-island,
   predictive-back), TV/console focus models, instruments, physical mechanisms
   (dials, latches, pull-cords), spatial/AR gestures. "A nicer dropdown" doesn't cut it.
2. **Intersection, not category.** One interaction × one unexpected domain beats a
   straight port — "scrubbing × latent space", "pinch zoom × abstraction level".
   Collisions that don't exist anywhere yet.
3. **State readable from motion alone.** Every component must sell itself in a
   ~12-second silent recording. If its appeal needs explanation, it fails.

## Gotchas

- `next/dynamic` adds no Suspense boundary of its own unless given `loading` (or `ssr: false`),
  so a lazy client component's first render suspends up to the nearest boundary above. In
  `/ui/<slug>` that is the page's, which hid the whole workspace behind its skeleton when the code
  panel first opened. Wrap every `dynamic()` component in its own `<Suspense>`.
- A dev preview that renders blank means the preview dev server isn't running: `next dev` alone
  doesn't start it. Use `pnpm dev:web`, or run `pnpm dev:previews` beside it. A built preview
  that renders unstyled means `public/previews` is stale: run `pnpm build:previews`.
- The preview dev server imports `scripts/build-previews.ts` and `scripts/preview-bundle.ts`
  once at startup, so an edit to either (the generated entry and HMR footer included) reaches dev frames only
  after restarting `pnpm dev:web`. HMR covers `src/lib` and content, not those two.
