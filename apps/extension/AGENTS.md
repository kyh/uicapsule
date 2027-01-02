# apps/extension

The Chrome MV3 extension (WXT): capture part of any page as a reference, or a request when signed out. Root `AGENTS.md` holds everything shared; this file is what only matters here.

- `pnpm dev:extension` builds to `.output/chrome-mv3-dev` (load-unpacked). `verify` gives it typecheck, tests and `wxt build`, the production build the store gets (`.output/chrome-mv3`).
- It imports `@repo/contract`, `@repo/inspector` and `@repo/ui`, never `@repo/service` or `@repo/db` (lint enforces it).
- `wxt prepare` is the turbo `generate` task `typecheck` depends on; it writes `.wxt/`.

## How it works

The extension (scaffolded from kyh/init's) works like Pond's
(raphaelsalaja/pond) with Mesurer's inspect bar: the toolbar icon toggles a bar at the bottom of
the page, as do the keyboard commands (⌥⇧R, ⌥⇧V) and the right-click menu, which adds "Save
this image/video". Each runs `entrypoints/overlay.ts` in the tab (`lib/overlay/`, React in an
open shadow root so no page CSS leaks either way; open because a closed root hides the focused
field from window key listeners). Both content scripts mount through `lib/ui-root/`
(`mountUiRoot`): the shadow root gets `@repo/ui`'s Tailwind (`ui.css`), so the extension's UI is
built from the site's own components (Dialog, Popover, Field, Input, Button, Toast) and looks as it
does on the web; no hand-written CSS for it. A shadow root matches no `:root` and ignores
`@property`, so `mountUiRoot` moves the tokens to `:host` and sets the registered properties'
initial values itself; it toggles `.dark` with the system. Portals take the root's `container`
(the ui components' `container` prop). The bar's UI lives in `packages/inspector` (`@repo/inspector`,
plain CSS scoped under `.uic-inspector` so it works in a shadow root or the web app; subpath
exports, no barrel), shared with the web app: Capture (Inspect: hover highlights, click snaps, drag
draws a box, handles move or resize it; Visible area; Full page, F, which the host opts into with `fullPage`) and Annotate (Select, Arrow, Pen, Text, with
undo), then the host's action: Save here, Copy prompt in the web app's preview frames. There is
no close button; Escape steps back, then closes. Both hosts get the bar's state and keys from
`useCaptureBar` (`@repo/inspector/use-capture-bar`): the selection, the tool and the last annotate
tool are one reducer (`capture-state.ts`, with tests), so a change to how the bar behaves is made
once, there, and each host supplies only its action and when its keys are live. Save hides the bar's chrome, screenshots the selection grown to fit the annotations, then
a save dialog over the page, then a toast. The background crops `captureVisibleTab` to the box; files cross to it as base64
(`lib/encoding.ts`) and it saves a reference with `saveReference` (`reference.prepare` → `PUT` → `reference.create`) with
`source` (page URL, element selector, scrubbed HTML, and the element spec `lib/spec.ts` reads:
computed styles, matching state rules, keyframes, custom properties, fonts). Selector, HTML and spec
exist only for a snapped, unadjusted box; "Include HTML" in Settings turns HTML and spec off together.
Full page (`lib/page.ts`) scrolls the page a viewport at a time, asks the background for each
`captureVisibleTab` (`tile`, spaced 550ms apart for Chrome's two-a-second limit), hides fixed and
sticky elements after the first tile, stitches them (`stitchPage`, at most 16,000px tall) and scrolls
back. Nothing in the dialog has to be typed: `lib/name.ts` names the capture from the element's label,
text and role, or the page title, and a cleared name becomes a neutral one ("Button on linear.app"), never page text again. Signed in, a name left as suggested (or cleared) is sent blank (`draftName` in `save-flow.ts`): the service names it, and fills an empty note and tags, from the capture with a vision model, the same step every client's save goes through (`reference-describe.ts`). A signed-out request keeps the suggested or neutral name. Every save also sends what the page says about what was saved as `source.post` (`lib/sources/`): `capturePost` tries each site reader, X first (`x-post.ts`: the post the pick is in, or the status page's post, read off the live DOM as the user sees it: text with emoji, author, time, photos at `name=orig`, a GIF's mp4 and a video's still, since X streams the video itself through a `blob:` URL the service then reads from the post), and falls back to the page's `og:`/`twitter:`/`article:` tags (`page-post.ts`). A new site is another reader that returns null off its own pages. The service keeps it on the reference, fills blanks from it and fetches only what it lacks. The dialog takes "Made by" (prefilled from the captured post's author: the post's on X, else the page's author meta tags) for everyone and tags
when signed in. A pick that lands anywhere in a post (`sitePost` in `capture-post.ts`: each reader
takes the closest post, so the exact block needn't be picked; X the `article`, Pinterest the
closest `/pin/` link or a pin page's biggest pin image, `pinterest-post.ts`, Dribbble the shot page,
`dribbble-post.ts`) saves that post, not a screenshot. The picker snaps to it too (`snap={postElement}` on `ElementPicker`, labelled "Post"), so hovering inside a tweet or pin highlights the whole post: signed in, the dialog's Save sends
`reference.saveLink` (`savePost` in `save-flow.ts`) with the post, name, note, maker and tags. The
server keeps one reference per post (`linkKey`), adds tags a kept one lacked, and brings the
post's media in the background. The dialog says whose post it is; the toast says "Saved", "Added
the new tags" or "Already in your references", with Open. Signed out, or a visible-area or
full-page capture, saves the screenshot as before. Kai (2026-12-19) dropped the per-site save
button marked.dev has: picking the post is enough. The extension has no auth of its own: its oRPC calls send `credentials: "include"`,
so the session cookie from signing in on the site rides along (Chrome treats a request to a host the
extension holds permission for as same-site, so `SameSite=Lax` doesn't stop it). The dialog asks the
background for `user.me` when it opens and asks again on window focus. Signed out, it files a request
issue instead, and shows the credit fields and a sign-in link; every signed-in save, the admin's
too, goes to the account's references. Settings
(service URL, attach video, include HTML, the optional `<all_urls>` grant video downloads need)
live on the options page. A picked `<video>` (or the only video inside the picked
element) is attached as its file when it is ≤4MB and an allowed type; otherwise the page records a
6s clip via `captureStream` + `MediaRecorder`; if that is refused (cross-origin without CORS, DRM)
the video URL goes under links. `/api/orpc`'s Origin guard (`lib/request-origin.ts`) admits
only the extension origins in `EXTENSION_ORIGINS`; signed upload URLs need no Origin check. Any build but a production one pins its ID
(`gndnanbepebpjjifhogmdlabbpddfgml`) with the public `key` in `wxt.config.ts`, may call
`http://localhost` and defaults its service URL to it; the production build (`wxt build`, `pnpm -F
@repo/extension zip`) drops the key and the permission and defaults to www.uicapsule.com, so the
Web Store ID must be added to `EXTENSION_ORIGINS` too. The store build is production mode, never a
custom `--mode`: WXT sets `NODE_ENV` to a custom mode's name, which turns `import.meta.env.DEV` on
and ships React's development build.

## Driving it headlessly

`pnpm e2e extension-capture` does the below up to the save dialog (`scripts/e2e/surfaces.ts`). By hand:

Launch Playwright's Chromium with
`launchPersistentContext("", { channel: "chromium", args: ["--load-extension=<.output/chrome-mv3-dev>"] })`
(`pnpm -F @repo/extension build --mode development` builds it without a dev server).
The toolbar icon and right-click menu can't be clicked headlessly, so do what they do from the service
worker: `chrome.scripting.executeScript({ files: ["/overlay.js"], target })` then
`chrome.tabs.sendMessage(tabId, { type: "overlay:toggle" })` (the icon), or `{ type: "overlay:start", tool }`
with `tool` `region`, `visible`, or `media` plus `src` (the image or video URL a right-click would
pass). Drive the bar by coordinates and keyboard (hover + click snaps, drag draws; 1/2 switch
Capture/Annotate, D/N/T/S pick Arrow/Pen/Text/Select, ⌘Z undoes, Enter saves, the name field is
focused in the dialog with its name selected, Enter saves, Ctrl+Enter from the notes; signed out neither does, since a
send is a public issue: click Send); its shadow root is open, so
`document.querySelector("uicapsule-capture").shadowRoot` reads field values; copy the build and move `<all_urls>` into
`host_permissions` so nothing prompts. Set `serviceUrl` in `chrome.storage.local` to `http://localhost:3000` with `EXTENSION_ORIGINS` set. Signed out, the
dialog's footer links to `/auth/login`; sign in from the page (`fetch` to `/api/auth/sign-in/email-otp` with a
code from the dev server's output), dispatch a window `focus` and it reads "Saves to <email>". Saving needs
`BLOB_READ_WRITE_TOKEN`, or `VERCEL_BLOB_API_URL` pointed at a local stand-in. A cloud session needs
neither, but saves to the live store without the stand-in. Headless Chrome can't
grant `activeTab`, so the capture itself needs `<all_urls>` in that copied manifest. To pick
posts without the real sites, `context.route` X, Pinterest or Dribbble (and their image hosts)
to a fixture page with the sites' markup (`article[data-testid='tweet']`, `[data-testid='tweetPhoto']`,
a status link around a `time`; a `/pin/` link around an `i.pinimg.com` image; `.block-media-wrapper`):
the overlay injects on the routed URL as on any page.
