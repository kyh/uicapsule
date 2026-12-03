# apps/web

The Next.js app, the request builder agent it serves, and the machine-readable surfaces. Root `AGENTS.md` holds everything shared; this file is what only matters here. Authoring a component is `content/AGENTS.md`.

## Routes worth checking

| Route                     | Proves                                                |
| ------------------------- | ----------------------------------------------------- |
| `/`                       | gallery grid, filters, search (`⌘K`)                  |
| `/ui/<slug>`              | detail page, live preview iframe, source-code drawer  |
| `/preview-frame/<slug>`   | the bare preview — what the cover-video skill records |
| `/r/<slug>.json`          | shadcn registry item (external CLI contract)          |
| `/r/registry.json`        | the full registry index                               |
| `/api/content/<slug>`     | source payload behind the docked code panel           |
| `/about`, `/request`      | static page; request form → GitHub issue              |
| `/contact`, `/privacy`    | prose pages (trust anchors)                           |
| `/terms`                  | prose page (trust anchor) — the Terms of Use          |
| `/llms.txt`               | llmstxt.org index — overview + full component catalog |
| `/sitemap.xml`            | every indexable URL, with `lastmod`                   |
| `/index.md`, `/<path>.md` | the Markdown representation of any page               |

**Previews are not compiled by Next.** `pnpm dev:web` runs `//#dev:previews`, a Vite dev
server on `:5174`, beside `next dev`; in development `/preview-frame/<slug>` loads the preview
from it and hot-reloads edits in place. If a dev preview is blank, that server isn't running
(`next dev` alone doesn't start it). Production frames load the bundles `pnpm build:previews`
writes to `apps/web/public/previews/`. Previews run sandboxed on an opaque origin, so
`localStorage` and `document.cookie` throw inside them by design.

## Content architecture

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
- **`/preview-frame/<slug>` is a sandboxed document.** A static route handler
  returns the shell (`lib/content/preview-shell.ts`) with
  `Content-Security-Policy: sandbox <PREVIEW_SANDBOX>` and no `allow-same-origin`, and the
  embedding iframe carries the same `sandbox`: a preview runs on an opaque origin with no
  cookies and no storage, even when its URL is opened top-level (so `/previews/*` answers
  CORS with `*`, since module scripts from an opaque origin are CORS fetches). The site talks
  to a frame only through `postMessage` (`lib/preview-protocol.ts`: inspect and control
  values in; ready with its controls, inspect copied, close and failed out; all zod-parsed), never `contentDocument`.
  Inspect runs inside the frame: the runtime lazy-loads `lib/content/preview-inspector.tsx`, the
  extension's bar (`@repo/inspector`, in a shadow root) whose action is Copy prompt. The frame
  builds the prompt (`lib/agent/inspect-prompt.ts`: `get_component` plus the pick and each
  annotation with the element it lands on) from the name, slug and site origin the inspect message
  carries, and writes the clipboard itself, inside the click or Enter, since a copy relayed to the
  site would have lost the gesture; the site only shows the toast. The site focuses the
  frame when inspect turns on so the bar's shortcuts work; Escape steps back, then closes it.
  A frame never follows the site's light/dark theme: the shell is always `color-scheme: light`
  with the light tokens, and each component paints its own background. Most are built for one
  look, so following the site flipped the frame's tokens under hard-coded colors. A component
  that ships both looks exposes the mode as a control, like any other setting. `NEXT_PUBLIC_PREVIEW_URL` (e.g.
  `https://preview.uicapsule.com`, a domain alias of this same Vercel project) moves frames to
  their own host, and `next.config.ts` redirects every other path on that host to www.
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

## Component requests

`/request` → oRPC `request.create` → GitHub issue labelled `request` (needs
`GITHUB_ISSUES_TOKEN`). Attachments go through `/api/request/attachments` to GitHub's own
`uploads.github.com/user-attachments/assets` store (the endpoint `gh --attach` uses; fine-grained
PATs allowed, repo write access required), capped at 4MB by Vercel's request-body limit.
Visitor text has `@` neutralized so it can't trigger the `@claude` workflow. The
`component-request.yml` issue template files the same kind of issue without the form.

Triage is manual: apply `ready` to accept, close as not-planned to decline. Applying `ready`
starts the **request builder**, an eve agent in `apps/web/agent` that `withEve` (next.config.ts)
serves beside the site at `/eve/v1/*` and `eve build` builds before `next build`; `next dev`
boots it too. Its GitHub channel (`channels/github.ts`, a self-managed GitHub App:
`GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_APP_SLUG`) starts a
session only when `kyh` (matched by user id, `lib/request-trigger.ts`) labels an issue that then
carries `ready` and not `building`, and continues it only on `kyh`'s `@<slug>` comments; anyone
else's label or mention is ignored. The hook sees the issue, not which label the event added, so
the label set stands in for it. The session runs the `build-requests` skill (its "Running as the
eve agent" section) in a Vercel Sandbox (`sandbox.ts`: eve's default image plus Node 26, pnpm,
ffmpeg, jq, python3, agent-browser, the Vercel CLI and eve-code's `gh` (`installCodeTooling`),
8 vCPUs; `VERCEL_EVE_GIT_SANDBOX_IMAGE` 404s on Vercel at eve 1.5.0). Its skills are every
`.claude/skills/*` directory and every link there into `skills/`, which `scripts/sync-agent-skills.ts` copies into the gitignored
`apps/web/agent/skills/` before `eve build` and `next dev`, because eve's discovery rejects
symlinked skill directories; a new skill reaches the agent on the next build. The channel checks
the repo out (detached, depth 1) before every turn and its firewall rule carries `git`; that
checkout also resets the firewall, so `gh`'s API grant comes from
`tools/refresh-github-access.ts`, which mints a token scoped to this repo from the App at the
start of each turn, so it never enters the sandbox; installation tokens last an hour, hence a
tool rather than setup. The agent's last reply is the issue comment; eve posts it. The `git`
extension is not mounted: its `pr` skill opens drafts. Agent PRs carry three variants behind a
`variant` control, each with a video: `tools/attach-video.ts` reads the mp4 from the sandbox and
posts it to GitHub's user-attachments store with `GITHUB_ISSUES_TOKEN`
(`@repo/service/request/github-upload`, the request form's uploader without `server-only`, which
would throw outside Next), so that token never enters the sandbox either. Local runs keep the GIF
on `kyh/pr-preview-assets`.
`BLOB_READ_WRITE_TOKEN` does enter the sandbox, because `vercel blob put` and `og:video` need
it. `EVE_BASE_URL` in the sandbox stops its own `next dev` from booting a nested agent. CI builds
with `--skip-sandbox-prewarm` (no Vercel credentials); only Vercel builds prepare the sandbox
snapshot. The skill still drains the queue locally.

## Agent-readable surfaces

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
  It is a stateless Streamable HTTP MCP server with two read-only tools,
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
  resource per file. They are the top-level `skills/`, the vendored `emilkowalski/skills`
  and `jakubkrehel/skills` entries `skills-lock.json` pins, read at runtime by
  `lib/content/skills-fs.ts`; `REPO_SKILLS` (`lib/agent/mcp-skills.ts`) names them for the site's
  pages, and a test holds it to exactly `skills/` and the lock. `.claude/skills/<name>` links to
  each, as in vibedgames, so dev agents and MCP clients load the same single copy; the rest of
  `.claude/skills` (first-party workflow skills, other third-party) is never served. How to use uicapsule itself lives in the server instructions
  (`serverInstructions`), not a skill. The ChatGPT/Codex plugin manifest lives in the
  `apps/openai-plugin/` workspace (`plugin.json`, `mcp.json`, `assets/`, and the `zip` script) and ships only inside the ZIP
  `pnpm plugin:openai [out.zip]` builds and uploads to OpenAI's plugin portal (`plugin.json` at the
  zip root, default `uicapsule-<version>.zip`: the same contract as vibedgames'
  `pnpm plugin:openai`, so keep it stable). The portal lists only skills bundled in the package,
  not ones `/mcp` serves, so the script stages every `skills/` folder in it, and the zip and `/mcp`
  ship exactly the same set; the script copies only the manifest files from `apps/openai-plugin/`, never a `skills/` folder there.
  The MCP server it declares (`mcp.json`) shows in the listing as an App. The portal verifies the domain through
  `/.well-known/openai-apps-challenge`, which serves the `OPENAI_APPS_CHALLENGE` env var. The served skills are pinned in `skills-lock.json` by Vercel's `skills` CLI and kept byte-identical to
  upstream (oxfmt ignores `/skills`). The CLI only writes agent folders, so `pnpm skills:sync` /
  `skills:update` (`scripts/vendor-skills.ts`) run it in a temp project and copy the result into
  `skills/`; provenance and the update recipe are in `skills/THIRD_PARTY.md`. It ships with each
  deploy, so there is no npm package to publish or version. `server.json` is its MCP Registry
  entry (`com.uicapsule/components`, DNS-verified); republish with `mcp-publisher publish` only
  when that metadata changes (bump `version` first; the registry rejects a republished one). The
  login token expires, so a 401 means log in again with the DNS key, which lives outside the repo
  at `~/.config/uicapsule/mcp-registry-ed25519.pem` on the maintainer's machine:
  `mcp-publisher login dns --domain uicapsule.com --private-key "$(openssl pkey -in <pem> -outform DER | tail -c 32 | xxd -p -c 64)"`.
- Runtime gate: `pnpm check:agent-endpoints` against a running server. `pnpm verify`
  cannot see status codes or headers.

## Share media

`pnpm og:video` is run by hand, never in `verify`: it records the home loop (`scripts/og-video/scene.html` → Blob `og/og.<date>.mp4` + poster, keys in `home-media.json`), writes `cover-media.json` and the Blob stills (`<cover key>.jpg`) for `/ui/<slug>`, and prints a per-slug `vercel blob del` for recorded covers it superseded.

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
