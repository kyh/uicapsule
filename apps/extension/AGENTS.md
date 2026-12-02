# apps/extension

The Chrome MV3 extension (WXT): capture part of any page as a component request. Root `AGENTS.md` holds everything shared; this file is what only matters here.

- `pnpm dev:extension` builds to `.output/chrome-mv3` (load-unpacked). `verify` gives it typecheck, tests and `wxt build`.
- It imports `@repo/contract`, `@repo/inspector` and `@repo/ui`, never `@repo/service` or `@repo/db` (lint enforces it).
- `wxt prepare` is the turbo `generate` task `typecheck` depends on; it writes `.wxt/`.

## How it works

The extension (scaffolded from kyh/init's) works like Pond's
(raphaelsalaja/pond) with Mesurer's inspect bar: the toolbar icon toggles a bar at the bottom of
the page, as do the keyboard commands (⌥⇧R, ⌥⇧V) and the right-click menu, which adds "Request
from this image/video". Each runs `entrypoints/overlay.ts` in the tab (`lib/overlay/`, React in an
open shadow root so no page CSS leaks either way; open because a closed root hides the focused
field from window key listeners). The bar's UI lives in `packages/inspector` (`@repo/inspector`,
plain CSS scoped under `.uic-inspector` so it works in a shadow root or the web app; subpath
exports, no barrel), shared with the web app: Capture (Inspect: hover highlights, click snaps, drag
draws a box, handles move or resize it; Visible area) and Annotate (Select, Arrow, Pen, Text, with
undo), then the host's action: Request here, Copy prompt in the web app's preview frames. There is
no close button; Escape steps back, then closes. Request hides the bar's chrome, screenshots the selection grown to fit the annotations, then
a request dialog over the page, then a toast. The background crops `captureVisibleTab` to the box; files cross to it as base64
(`lib/encoding.ts`) and it files through the same `/api/request/attachments` + `request.create` as
the form, adding `capture` (page URL, element selector, scrubbed HTML) that the issue body renders
under "Captured from". Selector and HTML exist only for a snapped, unadjusted box. Settings
(service URL, attach video, include HTML, the optional `<all_urls>` grant video downloads need)
live on the options page. A picked `<video>` (or the only video inside the picked
element) is attached as its file when it is ≤4MB and an allowed type; otherwise the page records a
6s clip via `captureStream` + `MediaRecorder`; if that is refused (cross-origin without CORS, DRM)
the video URL goes under references. Both routes' Origin guard (`lib/request-origin.ts`) admits
only the extension origins in `EXTENSION_ORIGINS`. The dev build pins its ID
(`gndnanbepebpjjifhogmdlabbpddfgml`) with the public `key` in `wxt.config.ts`; `pnpm -F
@repo/extension zip` (`--mode store`) drops it, so the Web Store ID must be added to
`EXTENSION_ORIGINS` too.

## Driving it headlessly

Launch Playwright's Chromium with
`launchPersistentContext("", { channel: "chromium", args: ["--load-extension=<.output/chrome-mv3>"] })`.
The toolbar icon and right-click menu can't be clicked headlessly, so do what they do from the service
worker: `chrome.scripting.executeScript({ files: ["/overlay.js"], target })` then
`chrome.tabs.sendMessage(tabId, { type: "overlay:toggle" })` (the icon), or `{ type: "overlay:start", tool }`
with `tool` `region`, `visible`, or `media` plus `src` (the image or video URL a right-click would
pass). Drive the bar by coordinates and keyboard (hover + click snaps, drag draws; 1/2 switch
Capture/Annotate, D/N/T/S pick Arrow/Pen/Text/Select, ⌘Z undoes, Enter requests, the name field is
focused in the dialog, Ctrl+Enter files); its shadow root is open, so
`document.querySelector("uicapsule-capture").shadowRoot` reads field values; copy the build and move `<all_urls>` into
`host_permissions` so nothing prompts. Set `serviceUrl` in `chrome.storage.local` to `http://localhost:3000` with `EXTENSION_ORIGINS` set: without `GITHUB_ISSUES_TOKEN` a
submit ends at the attachments route's 503, which proves the Origin guard let it through.
