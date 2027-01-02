# apps/web

The Next.js app, the request builder agent it serves, and the machine-readable surfaces. Root `AGENTS.md` holds everything shared; this file is what only matters here. Authoring a component is `references/AGENTS.md`.

## Routes worth checking

| Route                         | Proves                                                               |
| ----------------------------- | -------------------------------------------------------------------- |
| `/`                           | hero prompt box, gallery grid, filters, search (`⌘K`)                |
| `/ui/<slug>`                  | detail page, live preview iframe, source-code drawer                 |
| `/preview-frame/<slug>`       | the bare preview — what the cover-video skill records                |
| `/r/<slug>.json`              | shadcn registry item (external CLI contract)                         |
| `/r/registry.json`            | the full registry index                                              |
| `/r/<slug>/<reg>/<item>.json` | one item of an `upstream` component, from our backup of its author's |
| `/api/references/<slug>`      | source payload behind the docked code panel                          |
| `/about`, `/request`          | static page; reference form → your references, or a GitHub issue     |
| `/settings`, `/admin`         | account; every component (admin only)                                |
| `/share`                      | share target: a shared link → your references, or a GitHub issue     |
| `/u/<user>[/<slug>]`          | a profile (its owner's captures too); a published component          |
| `/ui/ref_<id>`                | one of your references, in the same workspace, with Build this       |
| `/contact`, `/privacy`        | prose pages (trust anchors)                                          |
| `/terms`                      | prose page (trust anchor) — the terms                                |
| `/llms.txt`                   | llmstxt.org index — overview + full component catalog                |
| `/sitemap.xml`                | every indexable URL, with `lastmod`                                  |
| `/index.md`, `/<path>.md`     | the Markdown representation of any page                              |

**Previews are not compiled by Next.** `pnpm dev:web` runs `//#dev:previews`, a Vite dev
server on `:5174`, beside `next dev`; in development `/preview-frame/<slug>` loads the preview
from it and hot-reloads edits in place. If a dev preview is blank, that server isn't running
(`next dev` alone doesn't start it). Production frames load the bundles `pnpm build:previews`
writes to `apps/web/public/previews/`. Previews run sandboxed on an opaque origin, so
`localStorage` and `document.cookie` throw inside them by design.

## Gallery architecture

The gallery is filesystem-driven; the web app never depends on a component's package by name:

- `apps/web/src/lib/references/component-fs.ts` indexes `references/*/meta.json` and reads source
  only for downloads/registry requests. `component-schema.ts` supplies the shared metadata
  parser and inferred types for the loader and `check:references`;
  `component-data.ts` wraps it in `"use cache"` server functions (gallery cards, search
  index, shadcn registry). The `"use cache"` + `cacheLife("max")` pairing is intentional,
  not an oversight — a gallery component only ever changes on deploy.
- `apps/web/src/lib` is layered: the root (`site-config`, `assets`, `auth-client`) imports
  nothing above it, `lib/references/` builds on the root, and `lib/agent/` builds on both. Nothing
  imports upward, so a new module goes in the lowest layer whose imports it needs.
- The home gallery ships every card in the static shell and filters in the browser
  (`references/gallery.ts`, pure). Only a leaf reading `useSearchParams` suspends; don't wrap
  the grid in that Suspense boundary or hydration remounts every card.
- The home hero's prompt box and the `⌘K` panel run a search through one hook
  (`components/apply-search.ts`): it writes the filter to the address and lands on `#gallery`, the
  toolbar under the hero. The hero stays mounted above the results, so nothing shifts. The
  header's search pill is hidden (`hero.css`) until the prompt box scrolls away; `⌘K` always works.
- `partialPrefetching` is on: a default `<Link>` prefetches only its route's shared App
  Shell. Gallery cards are `PrefetchLink` (`components/prefetch-link.tsx`), upgrading to
  `prefetch={true}` on hover/focus/touch; viewport `prefetch={true}` would cost one request
  per visible card.
- **Previews never compile into the Next app.** `scripts/build-previews.ts` (turbo
  `//#build:previews`, which web's build depends on) bundles every `references/<slug>/preview.tsx`
  with Vite 8 (Rolldown, ~3s for every preview; one build, shared chunks, `lib/references/preview-runtime.ts` as the boot wrapper)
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
  `next dev` watches. `@repo/ui/globals.css` doesn't scan
  `references/**`, so the site's CSS carries no component classes.
- **`/preview-frame/<slug>` is the trust boundary for published components.** A static route handler
  returns the shell (`lib/references/preview-shell.ts`) with
  `Content-Security-Policy: sandbox <PREVIEW_SANDBOX>` and no `allow-same-origin`, and the
  embedding iframe carries the same `sandbox`: a preview runs on an opaque origin with no
  cookies and no storage, even when its URL is opened top-level (so `/previews/*` answers
  CORS with `*`, since module scripts from an opaque origin are CORS fetches). The site talks
  to a frame only through `postMessage` (`lib/preview-protocol.ts`: inspect and control
  values in; ready with its controls, inspect copied, close and failed out; all zod-parsed), never `contentDocument`.
  Inspect runs inside the frame: the runtime lazy-loads `lib/references/preview-inspector.tsx`, the
  extension's bar (`@repo/inspector`, in a shadow root) whose action is Copy prompt. The frame
  builds the prompt (`lib/references/inspect-prompt.ts`: `get_ui_details` plus the pick and each
  annotation with the element it lands on) from the name, slug and site origin the inspect message
  carries, and writes the clipboard itself, inside the click or Enter, since a copy relayed to the
  site would have lost the gesture; the site only shows the toast. The site focuses the
  frame when inspect turns on so the bar's shortcuts work; Escape steps back, then closes it.
  A frame never follows the site's light/dark theme: the shell is always `color-scheme: light`
  with the light tokens, and each component paints its own background. Most are built for one
  look, so following the site flipped the frame's tokens under hard-coded colors. A component
  that ships both looks exposes the mode as a control, like any other setting. `NEXT_PUBLIC_PREVIEW_URL` (e.g.
  `https://preview.uicapsule.com`, a domain alias of this same Vercel project) moves frames to
  their own host, and `next.config.ts` redirects every other path on that host to www. A
  separate registrable domain would also keep a flagged user preview off uicapsule.com's
  Safe Browsing reputation; it is the same one env var.
- **Users publish components to their account** (contract and service `reference/component-*`,
  rows of kind `component` in `reference`, `@repo/db/drizzle-schema-reference`): the same thing
  as a `references/<slug>`, built from a reference but hosted rather than committed, so their code never
  enters the repo. **Visibility is the author's** (`private` by default, `public` = its page and a
  listing on `/u/<username>`). **The profile is one masonry feed and owner-aware**:
  inside its Suspense boundary the server reads the session and streams either `PublicFeed` (public
  components and captures) or `OwnerFeed` (every component and capture, newest first), never one then the other. A
  component and the reference it was built from are one card (`feedItems`), searched by both; the reference's
  actions are in its menu. Building starts on the reference's page (`/ui/ref_<id>`), never from a feed card. A capture's box is sized from the picked element (`ReferenceSummary.ratio`), 4:3 when there is
  none, and never from the loaded file, so the feed does not shift. The
  session read passes `disableRefresh`, since a page cannot send the renewed cookie. There is no `/references` list: an
  account without a username has no profile, and `/settings` is where it claims one. They never enter the gallery: the gallery is `references/` only, and
  `/admin` lists every account's components (`admin.components`). Slug is unique per user.
  Accounts carry a `username` (better-auth `username` plugin, validated by `handleSchema`),
  claimed on `/settings` or at first publish; a component lives at `/u/<username>/<slug>`, its frame
  at `/preview-frame/u/<username>/<slug>` (`componentPreviewFrameSrc`). A private component's
  frame opens only with `?key=` (`preview-key.ts`, an HMAC of its id under the auth secret), which
  `previewUrl` adds for its owner, and is never CDN-cached. Every bundle carries its source under
  `source/` (`source/preview.tsx` required); `/u/<username>/<slug>` lists it.
  - **Bundle contract: plain ESM, React from us.** Any bundler works. `index.js` default-exports
    a component rendered with no props (an optional `controls` export is parsed and fed to it
    like a curated preview's); `index.css` is required (may be empty); other files sit
    in up to four folders, referenced by absolute URL under the `assetBase` the server hands out.
    `BUNDLE_SHARED_MODULES` (react, react-dom, motion and their subpaths) stay external: the shell's
    import map points them at `/previews/_runtime/*`, which `build:previews` builds once
    (`buildComponentRuntime`), with `_runtime/boot.js` (`lib/references/component-boot.ts`) importing the entry
    named in `<meta name="uicapsule-entry">` and handing it to `startPreview`, and `_runtime/base.css`
    (theme + preflight). So a user bundle carries no React and every published frame shares one copy.
  - **Flow** (MCP tool / agent tool): `get_ui_upload_urls` / `start-publish` with a slug (quota, server-generated bundle id, `assetBase`) →
    `get_ui_upload_urls` / `get-upload-urls` with the bundle and files (one signed URL per file not already stored) → `PUT`
    each file → `publish_ui` / `publish-component` (checks every file is in Blob, upserts the
    row, links the captures it was made from in `component_capture`). `reference.setComponentVisibility` / `update_ui` with `visibility` flips it public or
    private. Logic lives once in `@repo/service/reference/component-publish`; oRPC carries only the owner's
    `reference.components`, `setComponentVisibility` and `unpublish`, and every caller is a thin wrapper. A signed URL is `/api/upload?token=<grant>.<HMAC>` (`service/src/storage/`,
    shared with references: `signedUploadUrl`, `upload-token.ts` keyed off the auth secret), pinning pathname, content type and size for 15 minutes; the route
    streams the body with a size cap and `put`s it with `allowOverwrite: false`, so a bundle is
    immutable (409 on a second write). Uploads pass through our function rather than Blob client
    tokens so a plain `curl` can do it, which caps a file at 4MB (Vercel's body limit). Blob keys
    use the user id, never the username: `components/<userId>/<slug>/<bundle>/<file>`.
    `reference.unpublish` / `delete_ui` deletes the slug's whole prefix, then the row, so a failed Blob delete keeps the component to delete again (`reference.remove` does the same for a capture, and sweeps its folder once more after the row goes). A
    bundle published meanwhile comes down with it: unpublish deletes a row that points at a bundle it deleted, and a publish checks its files again inside its transaction, once it holds the database's write lock, so a refused one writes nothing.
  - **`/settings`** (`user.account`, `user.revokeApp`; `service/src/user/`) shows the username
    (claimable there, never changed once set), agent builds left this month, the
    connected apps, private skills and Delete account. **Deletion** is better-auth's `deleteUser`
    (`user.deleteUser.enabled`), which needs a session from the last day (`SESSION_EXPIRED`
    otherwise: sign in again); `pnpm delete-account <email>` (`:remote` reads
    `.env.production.local`) does the same for a request by email. Both go through
    `internalAdapter.deleteUser`, whose `databaseHooks.user.delete.before`
    (`service/src/account/account-files.ts`) empties `components/<userId>/` and
    `references/<userId>/` first, so a failed Blob delete keeps the account and its files to retry (better-auth has already deleted its sessions by then, so the user signs in again). Its `after` sweeps both again, and `/api/upload` refuses a file for an account that is gone and removes one stored as it went, so an upload URL handed out before the deletion leaves nothing. Outside production with no Blob token there are no files, so the hook skips them. Rows go
    by foreign-key cascade. Never delete a user row by hand: its files would be orphaned, and the
    privacy policy promises they are deleted. **Disconnecting an app** deletes its consent and its
    refresh and access tokens; its JWT access tokens are stateless, so `/mcp` also checks on every
    signed-in call that the token's `azp` still has a consent (`accountForApp`), which makes it
    immediate.
  - **Members' skills are served to the member alone** (`user.connectSkills`, `user.disconnectSkills`;
    `service/src/skill/`, table `skill_token`). Some makers give their skills only to members, by a
    token. A person pastes theirs on `/settings` (the token or the whole install command), we check it
    with the maker and keep it sealed (AES-256-GCM under a key derived from `BETTER_AUTH_SECRET`, so
    rotating that secret means pasting it again). On a signed-in `skills/list`, `resources/list` or a
    read of any skill (`asksForSkills`), `/mcp` asks the maker with that
    account's token and adds what it answers. The answer is kept for a day
    (`skillReader`), in Vercel's Runtime Cache: per token, since members may own different skills,
    and sealed under that token, so deleting the token leaves nothing that opens it. Connecting always
    asks the maker, which refreshes the copy. Neither maker has a cheaper way to check a token than
    asking for the skills. A member's skill replaces the
    repo's of the same name (`withMemberSkills`): eight of animations.dev's are the full versions of
    Emil Kowalski's free ones. So what a `skill://` address holds depends on the account, and its
    cache hint is never public. **Never log or commit
    a member's skill, share its copy between tokens or keep it longer**: it is the maker's paid work,
    and asking again is what makes an ended membership end here too, within a day. A maker that refuses or is down adds nothing and breaks nothing. A new
    maker is an entry in `SKILL_SOURCES` (`@repo/contract/user/skill-source-schema`) and a reader
    beside `interface-craft.ts` and `animations-dev.ts`, on `askMaker` (`maker.ts`); it needs a token its server checks. Motion's AI Kit is not one: its
    skills call tools only Motion's own MCP server has, and Motion+ signs in with OAuth there.
  - **MCP account tools (publishing, references) are on the one `/mcp` server, and only they need
    sign-in.** `/mcp` serves everyone anonymously and lists them to everyone (`app/mcp/account-tools.ts`
    composes `upload-tools.ts`, `publish-tools.ts`, `reference-tools.ts` and `edit-tools.ts`, and `callsAccountTool` knows their names from
    it). A request with an `Authorization` header, or a `tools/call` naming one of them, goes through the token check instead; so an anonymous client's first publish call
    gets a 401 challenge, which MCP clients answer by running OAuth and retrying (the TS SDK does on
    any request, not only `initialize`), and nothing else ever asks for an account. `/mcp` is an
    OAuth 2.1 resource for that: better-auth's `@better-auth/mcp` plugin
    is the authorization server (dynamic client registration, CIMD client ids via
    `@better-auth/cimd`, PKCE, JWT access tokens from the `jwt` plugin, `/token` disabled in
    favour of `/oauth2/token`). ChatGPT may trade its code signed or
    unsigned only because of the two `patches/` on better-auth, which wait on
    better-auth/better-auth#10660 (why is in `pnpm-workspace.yaml`). In `packages/service/src/auth/`,
    `token-refusal-log.ts` logs every refused token request as `[oauth] token refused`, and `default-resource.ts` binds a sign-in that names
    no `resource` to `/mcp`, or its token would be refused there. Its pages are
    `/auth/login` → `/auth/consent`, and `/auth/error` for what it can't hand back. The route
    verifies tokens with `createMcpProtectedRequestHandler` against the JWKS (audience
    `MCP_RESOURCE`) and answers a missing token with the `WWW-Authenticate` challenge that
    points at `/.well-known/oauth-protected-resource/mcp`; `app/.well-known/[...path]`
    hands every well-known path to `getAuth().handler`. Issuer and resource come from
    `canonicalOrigin()` (production domain, else branch URL, else `BETTER_AUTH_URL`). The plugin
    tables (`jwks`, `oauth_*`) are in `drizzle-schema-auth.ts`, checked against
    `getAuthTables` by `auth-tables.test.ts`; array and JSON fields are `text({ mode: "json" })`
    because the Drizzle adapter does not serialize them on SQLite. `@better-auth/*` are pinned to
    better-auth's exact version and `@better-auth/core` is overridden to it, or two cores resolve
    and the plugin types break.
  - The frame route reads Turso on every request and lets the CDN cache a hit for 60s; a miss is
    never cached, so a fresh publish shows at once. `renderComponentShell` adds `script-src <shell
    origin> <bundle origin> <inline hashes>` to the sandbox CSP, so a published bundle can't load
    code from anywhere else. Publishing goes through MCP or the agent only: `pnpm bundle:component`
    builds the files and holds no credentials.
  - **Read side.** `@repo/service/reference/component-showcase` is the public view: a profile's
    public components and one public component with its source keys. `reference-showcase` is the
    same for captures: `publicReferenceView` names each field that leaves the account, so the
    captured markup, selector, styles and page text never do.
    Pages under `app/(main)/(app)/u/` read it directly, like the frame route reads the store.
- **A reference goes where its saver's work ends up** (contract `reference/`, service `reference/`, tables
  `reference`, `component_capture`, `agent_run`, `anonymous_write` in `@repo/db/drizzle-schema-reference`). In this
  section a reference is a row of kind `capture`: a
  screenshot or recording, a name, notes, links and, from the extension, the page and element. One
  flow for every client, written once as `saveReference` (`@repo/contract/reference/save-reference`): `reference.prepare` (anonymous: 5 uploads an hour per keyed IP hash,
  `anonymous-limit.ts`, and 5 requests filed, counted apart in `reference.create`, since an upload URL can be used again once its file is filed and deleted; a user: quota) → `PUT` each signed URL (Blob, `references/<userId|anonymous>/<id>/`)
  → `reference.create` (honeypot `website`; checks every named file is uploaded), and the server routes
  it. **Every signed-in account's**, the admin's included, is kept in the account (its owner's
  profile feed). **A visitor's** is filed as a `request` issue (`reference-issue.ts`: each file copied
  into GitHub's user-attachments store with `GITHUB_ISSUES_TOKEN` so the issue shows it inline,
  `github/github-issue.ts` files it with mentions neutralized, then the Blob uploads are deleted),
  and returns its URL. A reference needs a file or a link. Blob is public, so a file URL is unguessable rather than protected.
  It is private until its owner makes it public (`reference.update` with `visibility`, which needs a username).
  Every store function of `reference-store.ts` reads captures only, and every one of `component-store.ts` components
  only, so neither list ever shows the other's rows.
  A capture's builds (`Reference.builds`) are read from two places: the components linked to it
  (`component_capture`, many to many, a link gone with either side) and the UICapsule agent's runs on it
  (`agent_run`, `run-store.ts`; `capture_id` and `component_id` are `set null` on delete, so a run outlives
  both and still counts against the quota). A run and the component it made read as one build. A run's
  `status` is a one-way state machine, `queued` → `building` → `ready` | `failed`
  (`@repo/contract/reference/build-status`; `moveRun` refuses any other move), target `account` |
  `repository`, `pull_request_url`. A capture reads as saved / building / built / failed from all of its
  builds (`referenceBuildState`). Logic lives once in `@repo/service/reference/reference-service` (an account's saves, reads and builds; beside it `reference-enrich.ts` the workflow that fills a save in, `reference-import.ts` reading a link, `reference-visitor.ts` the issue path); the oRPC router and the MCP
  write tools (`save_ui` / `build_ui`, and `update_ui` / `delete_ui`, which take any of the account's own ids, with uploads
  through the shared `get_ui_upload_urls`) are thin wrappers; reading one is the shared `search_ui` / `get_ui_details` (below).
  **A reference is a component not built yet**, so it opens in the same workspace as `/ui/<slug>`:
  the same URL, `/ui/ref_<id>` (`_components/reference-workspace.tsx`, read on the server for its owner, then kept fresh by the client query, `noindex`; anyone else gets
  `PublicReferenceWorkspace` when it is public, and is sent to `/auth/login` signed out when it isn't) shows the capture where the live preview would be, `ReferenceInfo` beside it, and
  Build this (`components/reference-build.tsx`, shared with the profile feed) where the install
  command would be. Publishing with the reference id is what turns it into that component.
  A reference also carries `tags` (normalized: lowercase, dashed, at most 10), `author` (who made the
  original, distinct from a visitor's `credit`) and, for a picked element, `source.spec`
  (`@repo/contract/reference/element-spec`: computed styles of it and its first 40 descendants, the
  readable stylesheet rules that change them on hover/focus/press, their keyframes, custom properties
  and fonts, under 48KB), read in the page by the extension's `lib/spec.ts`. The profile feed ranks
  with `matchReferences` (`reference-search.ts`, pure) over the account's references (at most 500, so
  in memory). An account's save returns at once, and its `status` is a state machine
  (`ReferenceStatus` in `reference-schema.ts`): `saved`, then `enriching` once its workflow run picks
  it up, then `ready`, or `failed` when the run couldn't settle it (a save with nothing to fill starts
  `ready`). Both status machines, this and a build's, are one `statusMachine`
  (`@repo/contract/src/status-machine.ts`): the moves are listed once, and `moveReference` and
  `moveRun` update a row only from a status listed before the one asked for, so no step is skipped.
  The run is `enrichReference` (`reference-enrich.ts`), a [Workflow SDK](https://workflow-sdk.dev/docs)
  function started with `start`: read its steps there. Each step is retried and may run twice, so keep
  it safe to repeat, and pass file names between steps, never bytes. Its payloads are deleted as it
  ends (`experimental_retention: 0`, which the privacy page promises). `withWorkflow` in
  `next.config.ts` writes its routes to `src/app/.well-known/workflow/` (ignored by git, a turbo
  output); locally runs live in `.next/workflow-data`, listed by `pnpm exec workflow inspect runs`.
  Code an eve tool imports must never reach a module that imports `workflow`: eve's build refuses it,
  since a session is already a workflow run of eve's own. The feed and detail page show a grey dot and
  poll while it settles; the detail page also polls, slower, while a build is under way (`lib/reference-poll.ts`), since a stream ends before its build's row does. Nothing else moves a row whose run or agent session was lost, so `failStranded`
  (`reference-store.ts`) fails stranded rows in the database before an account's references, one
  reference or its quota are read: one conditional update per table, by the bounds in
  `@repo/contract/reference/stale-after` (a reference settling an hour from its save, an agent run
  `queued` 5 minutes or `building` 24 hours, the Vercel Sandbox's longest session, from when it
  entered that state). The view renders the row as stored. What the extension read off
  the page comes as `source.post` (`@repo/contract/reference/captured-post`: a site's post, or the
  page's `og:`/`twitter:`/`article:` tags; the extension's `lib/sources/`, X first) and is stored as
  the row's `post`; its text, title and author fill blanks before anything is fetched. Saved with
  links and no files, the first link is read through
  `reference/sources/`: `read-link.ts` picks the first `LinkSource` (`source.ts`: `matches(url)` and
  `read(url)`, giving text, title, author and media URLs, downloading nothing) that claims it, else
  `page-source.ts`, and falls back to the page when a site's own reader fails. `page` reads any page
  through `link-preview.ts` (every hop resolved and refused unless public, and connected through `pinned-send.ts`, whose undici
  dispatcher resolves again at connect and hands the socket only public addresses, so DNS
  rebinding can't slip past the check; IPv6 carrying a private IPv4 (mapped, 6to4, Teredo) is
  refused; 1MB page cap, OpenGraph
  and X's `Name (@handle) on X` title): its `og:video` with `og:image` as the still, else the image,
  never an avatar. `x-source.ts` reads X posts, whose page tags carry one poster frame: X's public
  embed endpoint (`cdn.syndication.twimg.com/tweet-result`, react-tweet's source, free, no key),
  then FxTwitter's API. The paid X API (about $0.005 a read) and yt-dlp (a Python binary) were
  passed over. A new site is one more `LinkSource` listed in `read-link.ts` (Pinterest is on hold,
  Kai). `mediaFiles` then stores every item (four at most; X brings a quoted post's when it has none)
  as `media-<n>.<ext>` with `media-1-poster.<ext>` first when all are videos. An account's import
  streams a video from the source into Blob (`putFile` multipart), never held whole, up to 100 MiB
  (a rendition declaring more is passed over; one running past it errors its stream, so the
  multipart upload never completes and nothing is kept), while images (read whole) share one 64 MiB budget per import, read one after another; when a
  site's own media all fail, the captured media and then the page's stand in. `storeFiles` keeps
  whichever files were written when one fails. The workflow run's write compares each field with
  what the save put there inside the update itself (`reference-fill.ts`, SQL `CASE`), and skips any
  field listed in `reference.edited` (every owner edit adds its fields there), so an owner's edit made
  at any moment meanwhile is kept, a cleared field included. A streamed video's 240s limit counts from
  its first read, since it sits unread while later items open. `reference.preview` gives the form the same read to prefill. A save that uploaded its
  own files never re-fetches media: it only reads the captured post, or a site's source (never a
  plain page), for the text and author when a field is blank. A visitor's request with only a link a site's source claims
  imports too (10MB cap, GitHub's attachment limit; one import per request filed, which
  the hourly allowance already counts), so the issue carries the media. The agent's `read-link` tool reads any link for a request that
  lacks its files. Every signed-in save then fills its empty name, note and tags in
  `createReference` itself, so the extension, the form, the share sheet and `save_ui` all get it:
  `reference-describe.ts` sends the stills (imported ones, else the uploads read back from Blob,
  four at most), the frame sheets of its first two videos (below), the source's title and text, the picked HTML and the account's existing tags to
  `anthropic/claude-haiku-5.5` through AI Gateway (OIDC on Vercel, no key) for one structured
  answer, 20s timeout, fail-open: the source's title and text, or "Saved from <host>", stand in.
  One call, not an eve agent: metadata needs one look, not tools or a sandbox, and a save can't
  wait minutes. Every save is described, whatever its owner filled in: what the model saw is kept in `visualDescription`,
  which search reads, and the shared tags it picked in `visualTags`. `@repo/contract/reference/shared-tags` is the one list of tags: the gallery's filters, the model, and `publish_ui` all use it. An owner's tag is never rewritten; `searchableTags` adds the shared ones it stands for wherever a search or filter reads tags. A field the user filled is never replaced; visitors' requests skip the model. `get_ui_details` of a reference over MCP appends the
  screenshots as image blocks (`lib/agent/mcp-reference-images.ts`, sharp: WebP, 1200px wide, a tall
  capture in 1.5:1 tiles, six at most) and its first three videos' frame sheets, by wrapping the registered tool's executor in the route.
- **A video is read through frame sheets** (`reference/video-sheets.ts` in the service), since models and
  agents see images only: two JPEGs of 16 stills, each under its time in seconds. `overview` spans the whole clip;
  `moment` is where the most keeps moving in its first 30 seconds, frames 50ms apart (`frame-times.ts` picks
  it), and is left out when nothing moves or the clip is under 1.5 seconds. They sit in Blob beside the video as
  `<file>.overview.jpg` and `<file>.moment.jpg`, never in the row's `files`, so the site doesn't show them and
  deleting the reference's folder deletes them. The save's workflow run cuts them; a video saved before they
  existed gets them the first time `get_ui_details` opens it, but keeps the description it was saved with.
  mediabunny reads the file by byte range and `@napi-rs/webcodecs` (FFmpeg's decoders as a native addon, in
  `serverExternalPackages`, loaded only to cut) decodes it. `ffmpeg-static` was passed over: its FFmpeg is
  from 2023, and this decodes strangers' files. The labels are drawn as strokes because a function has no
  fonts. The request builder's sandbox still cuts its own frames with ffmpeg.
- **The request builder builds both** (`@repo/service/agent-build/agent-build`). Build on a reference POSTs
  `/eve/v1/session` (`agent-session.ts`, Vercel OIDC on Vercel) for a new `queued` run. The
  session is created empty, bound to the run (`building`), whose `target` says where it goes, and
  only then sent its first message, so the agent's `turn.started` hook (`agent/hooks/reference-material.ts`)
  always finds the build, and ends the session when that build already ended (a start reported failed
  because eve's answer was lost, which also asks eve to end the session): before the first model call it streams the reference's files from Blob into
  the sandbox's `/workspace/reference/files/` and writes `reference.md` (the brief), `reference.json`,
  `element.html` and `spec.json` beside them (`agent/lib/reference-material.ts`). The agent reads the
  reference only from there, with `read_file` for images and ffmpeg for video frames: there is no
  tool for it. Building again starts another build beside the earlier ones, each its own component
  or pull request. A user's (3 a month, `AGENT_BUILDS_PER_MONTH`, a username required) is
  `account`: the agent's tools (`start-publish`, `get-upload-urls`, `publish-component`, `report-build`)
  act only on the run bound to their own session, and its reference, and publish it, private,
  into its owner's account, and
  `refresh-github-access` refuses the session, so it can never push. An admin's (no quota, no
  username needed) is `repository`: the agent clones the repo, builds it like a `ready` issue,
  opens a pull request and records it with `report-pull-request`, which marks the build ready; the
  account tools refuse it. A user can always build with their own agent over MCP instead, which
  publishes into the account whoever they are. A `request` issue builds into a pull request when
  `kyh` labels it `ready` (below). `pnpm set-role <email> admin`
  (`:remote` for production) makes an admin (better-auth `admin` plugin, checked by
  `requireAdmin`).
- `/r/<slug>.json` serves the shadcn registry item. It is a `registry:item` whose files are all
  `registry:file` with a `target`, the shape the CLI installs without a `components.json`; keep it so.
  The docked code panel uses `/api/references/<slug>`; its viewer loads on demand. A component with
  `upstream` in its `meta.json` (`lib/references/upstream.ts`) has no source here: its item carries no
  files, only `docs` with the commands, and `/api/references/<slug>` is a 404. `/r/<slug>/<registry>/<item>.json`
  serves one item as the author wrote it, files included, from our backup of their repository
  (`references/AGENTS.md`), and `/r/<slug>/<registry>/registry.json` redirects to the index there, so
  `shadcn list` prints each item at our address. A registry that isn't a GitHub repository has no
  backup: those two forward to the author.
- `/ui/<slug>` is a docked workspace (`_components/component-workspace.tsx`): component list,
  preview + toolbar, code panel, info panel, in the `WorkspaceShell` it shares with
  `/ui/ref_<id>`. Switching components is a native `history.pushState`, which Next folds into its
  router, so the slug is read from `usePathname` (Back and Forward included) and the iframe swaps
  without a route remount (`use-workspace-history.ts`). Every splitter, panels and the preview's
  width alike, is one `useSplitter` (`use-splitter.ts`, its math in `splitter.ts`: pointer capture, keys, ARIA). The details and props panels start open and the code panel closed; sizes and open state live in
  `localStorage` (`panel-layout.ts`, a `useSyncExternalStore` store); an inline script applies
  them to CSS vars before first paint, so the server HTML stays default and hydration never
  mismatches. Every change is one action in `panel-layout-state.ts`. Drag a panel past half its
  minimum to collapse it. A drag writes the size to its own element and never to state: React and
  the store hear it once, when it ends. Opening and closing a panel (`docked-panel.tsx`) lays the
  workspace out at its final size at once, so the preview iframe resizes once, and slides the panel
  with `translate` (300ms, `ease-out-quint`, only under `data-sliding`); the toolbar and stage slide
  with it by the same class (`PANEL_SLIDE`). Never animate a panel's width or height. Copy buttons are
  `@repo/ui` `CopyButton` (which `CodeBlockCopyButton` wraps), so the icon swap stays the same everywhere;
  a field that copies on a click anywhere (the install box) builds on its `useCopyToClipboard` and
  `CopyStateIcon`. The install box remembers its tab in a cookie, which the page reads unawaited (`readInstallTab`) so only the box is a dynamic hole in the prerendered shell (`install-tab-store.tsx`), and its
  Prompt tab shows the whole prompt it copies (`componentAgentPrompt`).
- Gallery components exist as workspace packages only so pnpm installs their deps in
  isolation and the registry can report per-component dependencies.

## References and requests

`/request` is the reference form: signed out it files a `request` issue, with credit fields; signed in
(the admin too), it saves to the account's references (`reference.prepare` → `PUT` →
`reference.create`, the same calls the extension and `save_ui` make).

`/share` is the installed app's share target (`app/manifest.ts`, GET `?title&text&url`): `sharedLink`
(`lib/share-target.ts`) takes the first web address from any of the three, since X on Android puts it
in `text`. Signed in, it calls `reference.saveLink`, a protected find-or-create: one reference per
account and page, keyed by `linkKey` (`@repo/contract/reference/link-key`: https, no `www.`/`mobile.`,
twitter.com as x.com, no trailing slash, fragment or tracking) under the `(user_id, link_key)` unique
index, so two shares at once get the same id. Every account save with only a link (no files, no
picked element), from the extension, `/request` or `save_ui` too, takes the same key, so a page
saved there and shared later is one reference; a new one is saved at once like any link-only
reference, the same workflow run bringing its media and filling its name, and the page opens on
`/ui/ref_<id>`. Being protected, a lapsed session fails with Sign in rather than
falling through to a public issue. It saves without a tap only when the browser opened the page
(`Sec-Fetch-Site: none`, a share sheet or a Shortcut) or the site linked to it. A link tapped in a
native app (Mail, Slack) also arrives as `none`, so an automatic save of a page not already kept
lands with a toast offering Undo for 10 seconds, which deletes it through `reference.remove`. Signed out, nothing is
sent until a tap: Sign in (to `/auth/login?next=`, `lib/next-path.ts`, same-site only, which returns
to the share) or File public request, which goes through `saveReference` to a `request` issue and
shows the receipt. Saving drops the query from the address, so a reload can't save twice. With
nothing shared it explains the iOS Shortcut that stands in for Safari's missing share target.

Triage is manual: `kyh` labelling a `request` issue `ready` starts the **request builder** (issues
filed by the site, with `.github/ISSUE_TEMPLATE/component-request.yml`, or by hand). `/admin`
lists the open ones; Archive comments "Closed by admin" and closes one as not planned (`archiveRequest`, refused while building), and Mark ready (`admin.markReady` → `markRequestReady`) adds the
label with `GITHUB_ISSUES_TOKEN`, which must stay `kyh`'s: the builder ignores anyone else's
label. The builder is an eve agent in `apps/web/agent` that `withEve` (next.config.ts)
serves beside the site at `/eve/v1/*` and `eve build` builds before `next build`; `next dev`
boots it too. Reference sessions start over HTTP from `@repo/service/agent-build/agent-session` (see "The
request builder builds both"). Its GitHub channel (`channels/github.ts`, a
self-managed GitHub App: `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`,
`GITHUB_APP_SLUG`) starts an issue session only when `kyh` labels an issue that then carries
`ready` and not `building`, and continues one only on `kyh`'s `@<slug>` comments (both matched by
user id, `lib/github-trigger.ts`); anyone else's label or mention is ignored. The hook sees the
issue, not which label the event added, so the label set stands in for it. A failed
`pull_request` workflow run whose actor is the App itself starts a fix turn on that pull request
(`onWorkflowRun`, `builderCiFailure`), so a red agent PR doesn't wait on a comment; one the owner
pushed is left alone. The App must receive `workflow_run` webhooks, which need Actions: read. The
session runs the `build-references` skill (its "Running as the
eve agent" section) in a Vercel Sandbox (`sandbox.ts`: eve's default image plus Node 26, pnpm,
ffmpeg, jq, python3, agent-browser, the Vercel CLI and eve-code's `gh` (`installCodeTooling`),
8 vCPUs; `VERCEL_EVE_GIT_SANDBOX_IMAGE` 404s on Vercel at eve 1.5.0). Its skills are every skill in
`.claude/skills/` (its own directories and the links into `skills/` and `.agents/skills/`), the full set a local run has, which `scripts/sync-agent-skills.ts` copies into the gitignored
`apps/web/agent/skills/` before `eve build` and `next dev`, because eve's discovery rejects
symlinked skill directories; a new skill reaches the agent on the next build. The channel checks
the repo out (detached, depth 1) before every turn and its firewall rule carries `git`; that
checkout also resets the firewall, so `gh`'s API grant comes from
`tools/refresh-github-access.ts`, which mints a token scoped to this repo from the App at the
start of each turn, so it never enters the sandbox; installation tokens last an hour, hence a
tool rather than setup. A reference's build ends with `report-build` or `publish-component`, which record
the result on the reference; an issue build ends with the agent's last reply, which eve posts. The `git`
extension is not mounted: its `pr` skill opens drafts. Agent PRs carry three variants behind a
`variant` control, each with a video: `tools/attach-video.ts` reads the mp4 from the sandbox and
posts it to GitHub's user-attachments store with `GITHUB_ISSUES_TOKEN`
(`@repo/service/github/github-upload`, without `server-only`, which would throw outside Next), so that token never enters the sandbox either. Local runs keep the GIF
on `kyh/pr-preview-assets`.
`BLOB_READ_WRITE_TOKEN` never enters the sandbox either. An `account` build runs on text someone
else wrote and uploads only through the signed URLs its tools return, so its sandbox gets no Blob
credential at all: the selector (`sandbox.ts`) asks `sessionMayHoldCredentials` (no `account`
build bound to the session) when it opens. Any other session (a `repository` build, an issue or
pull request), whose `pnpm blob put` and `og:video` need the store, gets a placeholder token for
the same store and `VERCEL_BLOB_API_URL=https://blob.vercel-storage.com`, and the firewall adds the
real token to requests for that host alone (`agent/lib/blob-access.ts`). A checkout's firewall reset drops that rule, so
`githubNetworkPolicy` carries it again and `refresh-github-access` restores both; `attach-video`
is refused to an `account` session too. Egress is otherwise open (`"*"`): the agent installs from
npm, clones the public repo, loads fonts and downloads whatever a reference links to (`read-link`
returns media on any host), and an allow-list could not name those hosts ahead of time. With no
credential in the sandbox, open egress carries nothing to exfiltrate but the reference itself. The
sandbox installs the pnpm the root `package.json` `packageManager` names. A turn or session that
ends with its reference build still `building` fails the build at once
(`agent/hooks/unfinished-build.ts`, through `agentFailSession`, a no-op once the build is `ready`
or `failed`): a reference session gets one message, so nothing finishes it later, and
`failStranded` would otherwise wait out the 24 hours. `EVE_BASE_URL` in the sandbox stops its own `next dev` from booting a nested agent. CI builds
with `--skip-sandbox-prewarm` (no Vercel credentials); only Vercel builds prepare the sandbox
snapshot. The skill still drains open `ready` issues locally.

## Agent-readable surfaces

`apps/web/src/lib/agent/` is the machine-readable layer, and it is deliberately pure — no
Next imports, no filesystem — so it can be unit-tested without a runtime. The routes and
`src/proxy.ts` only feed it data.

- **One source per page.** `site-pages.ts` holds the prose for `/about`, `/install`, `/install/mcp`,
  `/install/extension`, `/contact`, `/privacy` and `/terms`; the JSX page and the Markdown
  representation both render from it. The `/install/*` pages are `InstallGuide`s
  (`mcpGuide`, `extensionGuide`): `install/_components/install-guide.tsx` lays the fields out by
  hand as a directory listing: a header with a button for each install that has a `headerLabel`
  (on the MCP page ChatGPT, Claude and Copy prompt, for any other agent; a `brand` gives
  a listing's button that store's mark and colors), the showcase,
  then Overview, Install, Permissions and FAQ tabs beside an aside with the server URL,
  a sign-in note and links. An
  install is one `GuideInstall` (a client, how, and a listing or something to copy); the header
  and the Install tab's picker both read `installs`. `installPage` derives the Markdown
  blocks from the same fields.
- **MCP tool names come from `lib/agent/mcp-tools.ts`.** Page copy and the install demos read
  `MCP_TOOLS` and `mcpTool`; `account-tools.test.ts` and `check:agent-endpoints` fail when the
  server lists a tool the index doesn't name. Rename a tool there, not in the copy.
- **Install showcases imitate the real UI.** Each `GuideFeature` names a `demo`, and
  `install/_components/showcase.tsx` plays the matching `scene-*.tsx`. A scene uses the real
  `@repo/ui` and `@repo/inspector` parts and the classes of the screen it shows, with copy and
  steps that exist in the product: change the product screen, change its scene.
  Never edit the copy in only one of the two. Copy carries `**bold**`, `` `code` `` and
  `[label](href)` inline markup, read by the one tokenizer in `inline-markup.ts`.
- **The privacy and terms pages are plain language, modeled on marked.dev/privacy and /terms**
  (short titled sections, no legalese), and every sentence is true of this code. A change to what
  the site collects, stores, logs, or sends to a third party (a new analytics event, processor,
  cookie or form field) changes `privacyPage` in the same commit, and bumps `LEGAL_DATE`.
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
- **`/mcp` has two jobs**, the terminology and references of root `AGENTS.md` → Why UICapsule exists,
  and copy that describes it (server instructions, `server.json`,
  README, install prompt, `/install/mcp`, `/llms.txt`, about page) names both: **skills** help an agent build
  better UI in any project, and `search_ui` and `get_ui_details` give it **references** to build from: this gallery's
  working components, what accounts made public and, signed in, the user's own private screenshots and videos (their taste). A new skill belongs only
  if it serves the first job; a new tool only if it serves the second. `report_issue` (`report-tools.ts`, `github/agent-report.ts` in the service) serves neither: an agent files a problem
  only a code change here can fix as a public issue labelled `bug` and `agent reported`, signed in or not, five an hour per client
  (bucket `report`). It is filed as `kyh` with `GITHUB_ISSUES_TOKEN`, so its mentions are neutralized, tokens, keys, private file
  addresses, emails and home folders are taken out, and its text sits in code. An open issue with the same title answers instead of
  a copy. Its text is a stranger's: verify a report before acting on it. Publishing your own component is the one extra: its tools and the reference tools are the
  part that needs sign-in (see Gallery architecture), and copy says so wherever it says "no account".
  It is a stateless Streamable HTTP MCP server with two read-only tools, `search_ui` and `get_ui_details`
  (`app/mcp/catalog-tools.ts`), one per action across every reference. Both answer anyone, with what is featured or public; with a token
  they also reach the caller's own private components and captures (`visibleComponents` / `visibleComponent` in
  `component-showcase.ts`, `visibleReferences` in `reference-showcase.ts`), never anyone else's. To agents everything is a reference and never "a build"
  (Kai); results carry `kind`, `component` (working, with source) or `capture` (a screenshot, video or link nobody built yet),
  and an `id` `get_ui_details` takes: a gallery slug, `@<username>/<slug>` for a published component, or a
  capture's `ref_<id>` (`referenceSlug`; `referenceIdSchema` takes it with or without the prefix and
  stores it bare). A gallery slug is `gallerySlugSchema` (no `_`), enforced by `check:references` and
  `readComponentIndex`, so it can never collide with a reference. `callsAccountTool` also sends `get_ui_details` of a capture that isn't public and `search_ui`
  with `mineOnly: true` through the token check, so a signed-out client gets the sign-in
  challenge instead of an empty answer. `get_ui_details` returns everything: every metadata field, the source (a published component's fetched from Blob) and the preview URL. Source past `INLINE_SOURCE_MAX_BYTES` is listed with null content, and `guidance` gives the command that pulls it (Kai): Claude Code refuses a tool result over 25,000 tokens. Every tool that acts on UI is named `<verb>_ui` (Kai): `search_ui` takes `mineOnly: true` for the account's own UI, whose answer also carries `account` (its username and agent builds left, what `user.account` gives `/settings`), and `update_ui` / `delete_ui` act on an own capture or published component by the same id. Writes stay separate tools; every file upload, a component's or a capture's, goes through the one `get_ui_upload_urls` (`upload-tools.ts`, `for: component | capture`). They are oRPC procedures, registered by
  `@orpc/mcp`'s `McpRegistrar` on a fresh `McpServer` per request (`createMcpHandler` from
  `@modelcontextprotocol/server`). They stay out of `@repo/contract`: no client calls them
  over RPC. A tool's name is its router key, its title and hints are `mcp.tool` meta, a
  thrown `ORPCError` is a tool error. Every tool states `readOnlyHint`, `destructiveHint` and
  `openWorldHint`, from `reads` / `writes` / `destroys` in `lib/agent/mcp-annotations.ts`: the
  directories' scans flag a tool that leaves one to MCP's default, and one whose hint understates
  what it does. `writes` is for additive writes only; a tool that overwrites a saved field, deletes
  or revokes access is `destroys`, undoable or not. `openWorld` is spread on top for a tool that
  reads a page on the public web, or puts something at an address anyone can open or takes it down
  ([OpenAI: correct annotation](https://developers.openai.com/plugins/plugin-guidelines)). Every tool also states its sign-in
  in `_meta.securitySchemes` (`signInRequired` / `signInOptional`, `lib/agent/mcp-sign-in.ts`), and a 401
  repeats its `WWW-Authenticate` challenge in the body as `_meta["mcp/www_authenticate"]`: ChatGPT opens its
  sign-in only from those two, every other client from the 401 itself. Ranking and payload shapes live in
  `lib/agent/mcp-catalog.ts`; `catalog-tools.ts` only wires them to `component-data` and the service. The server declares
  `listChanged: false` for tools and resources (`lib/agent/mcp-capabilities.ts`): nothing changes
  within a deploy, and at the SDK's default every `subscriptions/listen` stream is held open
  until the function times out (300s). `search_ui` is also an MCP App
  (`io.modelcontextprotocol/ui`): its `_meta.ui` points at `ui://uicapsule/gallery-v4.html`, a
  single-file React view built by `@repo/mcp-app` (Vite + `vite-plugin-singlefile`, imported by the
  route as a string) that renders the result's `structuredContent` (`gallery-schema.ts`, the one
  shape server and view share) as the site's gallery, with CSP allowing only the asset origin; bump
  the URI's version on a breaking change. It also serves skills over MCP's skills extension
  (`io.modelcontextprotocol/skills`, SEP-2640): `skills/list`/`skills/get` and a `skill://`
  resource per file. They are the top-level `skills/`, the vendored `emilkowalski/skills`,
  `jakubkrehel/skills`, `ibelick/skills`, `anthropics/skills`, `vercel-labs/agent-skills` and `una/unslop-ui` entries `skills-lock.json` pins plus our own `visually-align`, read at runtime by
  `lib/references/skills-fs.ts` (every file, scripts included; an extension missing from its `MIME_TYPES` throws); `REPO_SKILLS` (`lib/agent/mcp-skills.ts`) names them for the site's
  pages, and a test holds it to exactly `skills/`, and that to the lock plus our own. `.claude/skills/<name>` links to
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
  `/.well-known/openai-apps-challenge`, which serves the `OPENAI_APPS_CHALLENGE` env var. Reviewers test the account tools by signing in as `REVIEWER_EMAIL` with the fixed code `REVIEWER_CODE` (both or neither; `auth/reviewer-sign-in.ts`), which is never emailed: give the reviewer both in the submission form, keep the address unguessable since the code is six digits, and unset both when no review is open. The third-party ones are pinned in `skills-lock.json` by Vercel's `skills` CLI and kept byte-identical to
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

`pnpm og:video` is run by hand, never in `verify`: it records the home loop (`scripts/og-video/scene.html` → Blob `og/og.<date>.mp4` + poster, keys in `home-media.json`), writes `cover-media.json` and the Blob stills (`<cover key>.jpg`) for `/ui/<slug>`, and prints a per-slug `pnpm blob del` for recorded covers it superseded.

## Page draw and loaders

- `PageDraw` is self-contained in `components/page-draw/`: an opaque canvas covers the page, traces
  what is under it as a dotted wireframe, then dissolves into it. A full page load
  draws everything, in 1.5s. A client navigation that leaves the page pending draws what is below the header, holding
  until it has loaded, then at twice the pace; one with nothing to load plays nothing. Input, reduced motion, a hidden
  tab or a time limit uncovers the page. To swap it, replace
  that folder, its two mounts (`(main)/layout.tsx`, `global-not-found.tsx`) and its `globals.css` import.
- A page says it is not ready with `data-page-pending`, and knows nothing of the draw. `WireframeLoader` and
  `Masonry` set it; tracing waits for it, up to 1.5s on a full load, so it draws the content and not its placeholder.
- Wireframes are the only loading animation, with no fades beside them. A `WireframeLoader` draws itself while
  `active`; `MediaReveal` uncovers its media from the top down (`wireframe-cover`), as the page draw does.
  Both move with `transform` alone, on real elements: a mask or gradient position repaints every frame, and Chrome runs a
  pseudo-element's animation inside a moving parent on the main thread. The footer mark borrows the probe; its outline and
  heads follow the logo's path, which no transform can, so they repaint a box the size of the mark and pause off screen.
- Never hide or clip the page itself for the draw: `clip-path` stops its IntersectionObservers
  (covers never load) and swallows clicks. Content scrolled under `[data-draw-header]` is not traced, nor
  is `data-draw-skip` or an SVG path too long to sample within a frame.
- A screenshot of a site page needs `agent-browser wait 3500` after `open`, or it shows the drawing.
  `/preview-frame` has no draw.
- `WireframeLoader` is the one loading placeholder. Size it to what replaces it, and give a page that
  loads its content `min-h-[calc(100dvh-(--spacing(16)))]` so the footer never moves.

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
  after restarting `pnpm dev:web`. HMR covers `src/lib` and `references/`, not those two.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
