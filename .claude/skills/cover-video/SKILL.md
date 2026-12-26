---
name: cover-video
description: Record a cover video for a content component, verify it looks right, upload it to Vercel Blob, and wire it into meta.json. Use when asked to generate/update a component's cover, preview video, or gallery thumbnail.
---

# Cover Video

Produce the looping cover video shown on the gallery card for a `content/<slug>` component.
Pipeline: stage → record → convert → frame-check → upload → update meta.json → confirm live.
A component with no motion at all (static markup) gets a 1600×900 screenshot uploaded as
`<slug>/<slug>.webp` instead — a video of nothing moving is dead weight on the card.

Target spec (matches existing covers + the `aspect-video` gallery card):

- 16:9, 1600×900, 60fps
- 8–15 seconds, h264 mp4, yuv420p, no audio, `-movflags +faststart`
- Shows the component's most flattering interaction loop, ending near the starting state so
  the loop reads cleanly

Use the session scratchpad for all intermediate files (raw mp4, mp4, frames, batch json).

## Design systems: trailer

A design system's cover (element tag `design-systems`) is a 12–15s trailer of the system, not a
scroll through its page. Author it as `.claude/skills/cover-video/trailer/shots/<slug>.js`: shots
of the real `/preview-frame/<slug>` at section anchors, camera moves and live control changes
through the `controls` props, told in beats per the stageshow skill's `references/motion.md`.
No overlay type: no title card, supers or end card, and no drawn shapes posing as UI. The
footage is the system's components and In-use screens, not its header or docs prose. The
gallery shows the systems side by side, so each trailer owns a camera grammar and a re-skin the
others don't use (Vellum: one take of pushes, density and radius reflow; Halogen: locked-off
cuts, lamp cycle in the dark; Fjord: a vertical descent, focus-hue sweep; Clementine: real
input, accent swaps behind accent-edged wipes). A new system picks one that's still free.
`trailer/README.md` has the format, the recording recipe and the gotchas; `shots/example.js`
is a working Vellum demo.

Staging and recording follow steps 2–5 with three changes: open
`file://<repo>/.claude/skills/cover-video/trailer/trailer.html?slug=<slug>` instead of the
frame, wait until `window.trailerReady` is true, and replace the batch with
`eval "trailerStart()"` and a `sleep` of the duration plus half a second before `record stop`.
Trim the held first frame as the README shows, so the loop is exactly `duration` long. Stills
for authoring come from `await trailerSeek(t)` plus a screenshot. Steps 6–7 are unchanged.

## 1. Preflight

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/preview-frame/<slug>
```

- Not 200? Start `pnpm dev:web` in the background and wait.
- Record `/preview-frame/<slug>` (bare preview) — never `/ui/<slug>` (site chrome).
- Read the component source and script a choreography: 3–5 beats covering the component's
  states, ~10–13s total, ending near idle.

Then detect where you run, since tools and the Blob token come from a different place in each:

```bash
[ "$CLAUDE_CODE_REMOTE" = "true" ] && echo cloud || echo local
```

- **cloud** (a Claude Code cloud session): install the tools first, dropping `sudo` as root:
  `sudo apt-get update -q && sudo apt-get install -y -q ffmpeg && npm i -g agent-browser@0.43.0`.
  Chrome is already there (`AGENT_BROWSER_EXECUTABLE_PATH`). `.claude/hooks/cloud-session.sh` has
  set `NEXT_PUBLIC_ASSETS_URL`, a placeholder `BLOB_READ_WRITE_TOKEN` and `VERCEL_BLOB_API_URL`
  (in a session on several repos the hook doesn't run, and `.env` holds them for `pnpm blob`);
  the "kyh" environment's network secret supplies the real token. Plain `node` may be older than
  26; `pnpm` scripts run on the Node 26 it pins.
- **local** (your machine, or the request builder's sandbox, which installed the tools and passes
  `BLOB_READ_WRITE_TOKEN` in): ffmpeg and agent-browser are on PATH; the token comes from the
  environment, else `.env.local`.

`pnpm blob` (step 6) does the same detection itself, so its commands are identical in both.

## 2. Stage the recording tab

Requires agent-browser ≥ 0.37 (`agent-browser --version`; upgrade with
`npm i -g agent-browser@latest`) and ffmpeg on PATH (`agent-browser doctor`). Recording
captures the tab you already have open — no new tab, no navigation — so stage everything
first, then arm capture. **Capture size locks when recording begins**, so the viewport must
already be 1600×900 before `record start`. Use a dedicated `--session` (e.g. `covers`) so a
parallel agent-browser user can't swap the active tab under you.

```bash
agent-browser --session covers close                         # fresh session, window foregrounded
agent-browser --session covers set viewport 1600 900              # before open: setting it after relaunches to about:blank
agent-browser --session covers open http://localhost:3000/preview-frame/<slug>
sleep 3
agent-browser --session covers eval "document.visibilityState + ' ' + window.innerWidth + 'x' + window.innerHeight"
# MUST print "visible 1600x900". "hidden" → the window is occluded; rAF freezes and the video
# will record frozen animation even though screenshots look fine. Close and reopen.
agent-browser --session covers screenshot <scratch>/stage.png   # Read it: layout ok,
                                                                # measure click coordinates HERE
```

Coordinates measured on `stage.png` are the coordinates the recording sees — same tab, same
viewport. `next.config.ts` sets `devIndicators: false`, so there is no dev badge to strip.

If the component is small in a 1600×900 frame (a pill, a toggle), scale the preview's inner
block before measuring — `transform: scale(1.8)` on `main`'s first child, origin center —
then measure buttons with `getBoundingClientRect()`. Never `zoom` the root: it rescales
`h-dvh` and pushes the layout off-screen.

A component animated with motion's `layout` (shared-layout morphs, `popLayout`) jumps for a
few frames under any CSS `transform` or `zoom` ancestor: motion measures in screen pixels but
applies in local units. Scale those with CDP instead, `Emulation.setPageScaleFactor` (pinch
zoom: layout is untouched, text stays sharp), then pan the visual viewport with a wheel.

To show a state the defaults don't, drive the controls during the take: a top-level frame is
its own parent, so `eval "window.postMessage({type:'uicapsule:props',values:{view:'music'}},'*')"`
inside the batch changes a control live. It also makes loops exact (end on the starting value).
Before `record start`, cycle every state once: a first mount stalls the main thread and shows
up as a one-frame teleport in the take.

## 3. Record: native mp4, `--fps 60`, ONE batch call

```bash
agent-browser --session covers eval "document.visibilityState"   # final occlusion check
agent-browser --session covers record start <scratch>/<slug>.raw.mp4 --fps 60
agent-browser --session covers batch < <scratch>/batch.json
agent-browser --session covers record stop
sleep 2
ffprobe -v error -show_entries stream=avg_frame_rate,width,height:format=duration -of default=nw=1 <scratch>/<slug>.raw.mp4
# expect 60/1, 1600, 900, duration ≥ 8
```

- **Always pass `--fps 60`.** The default is 30, which visibly stutters springs, drags and
  particle motion on the gallery card. 60 is the ceiling.
- **Record `.mp4`, not `.webm`.** agent-browser encodes webm with libvpx, which cannot
  sustain 60fps on photo-heavy pages; when it falls behind the take silently ends early
  (a 3–9s file, "No recording in progress" on stop) with no error. x264 keeps up. The
  native mp4 is ~20 Mbps full-range `yuvj420p` without faststart — step 4 normalizes it.
- **Entrance is the beat?** Pass the URL to `record start` so capture begins before the
  navigation: `record start <file> http://localhost:3000/preview-frame/<slug> --fps 60`.
  Stage on the same URL first anyway, so the viewport is already locked.
- A sub-second file is a known intermittent failure — re-record.
- Chrome's screencast stops sending frames for ~270ms on the first change after the page has
  been still for ~2.2s or more. Keep every still hold under 2s, or keep something drifting.

Individual CLI calls cost ~0.4s each — a 20-action take balloons from 12s to 27s. Write the
whole choreography as a batch file instead (timing lives in `wait` entries):

```python
# build <scratch>/batch.json with python: a JSON array of string arrays
[["wait","1500"],
 ["mouse","move","800","520"],["mouse","down"],
 ["mouse","move","740","545"],["wait","90"], ...smooth drag steps...
 ["mouse","up"],["wait","800"],
 ["mouse","move","828","584"],["mouse","down"],["mouse","up"],["wait","120"],  # a click
 ["mouse","wheel","-250"],                                                     # zoom/scroll
 ["press","Escape"],
 ["eval","document.querySelector(\"button[aria-label='Close']\")?.click()"],  # see below
 ["keyboard","type","hello"], ...]
```

- Coordinate clicks are move/down/up triads — `click` only takes selectors/@refs.
- **Don't `click <selector>` on an element that never stops moving** (a drifting wall, a
  card in a perpetual animation): actionability waits stall for ~10s and wreck the timing.
  Dispatch it from `eval` with `.click()` instead — instant, and React `onClick` fires.
- A batch step that errors aborts the rest of the batch; the recording keeps running until
  `record stop`. Check the batch output, not just the file.
- Drags need several intermediate `mouse move` steps with 80–120ms waits or they read as
  teleports. At 60fps every step is visible, so use more, smaller steps rather than fewer.
- macOS-style docks magnify under a horizontal sweep and shift their icons: approach the
  target vertically after the dock relaxes, or the click lands on a neighbour.
- `press Escape` only reaches an element that has focus; prefer a visible close control.
- The OS cursor is not captured — favor components whose feedback is visible (touch
  indicators, hover states, motion). Verify state-dependent coordinates (buttons that only
  exist mid-flow) from an earlier interactive session on `/ui/<slug>`.

## 4. Convert

```bash
ffmpeg -y -i <slug>.raw.mp4 -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -color_range tv -an -movflags +faststart <slug>.mp4
```

(Recording is already 1600×900 at 60fps — no scale or fps filter needed; the mp4 keeps 60.
If size is off, you staged wrong; go back to step 2 rather than upscaling.) Photo-dense
components (a wall of images in constant motion) come out 20MB+ at crf 18; use crf 24
there — existing covers sit between 1 and 10MB.

## 5. Frame-check (do not skip, do not upload on failure)

```bash
DUR=$(ffprobe -v quiet -show_entries format=duration -of csv=p=0 <slug>.mp4)
ffprobe -v quiet -show_entries stream=width,height,codec_name,avg_frame_rate -of csv=p=0 <slug>.mp4
for p in 8 30 55 80 92; do
  ffmpeg -y -v error -ss $(python3 -c "print($DUR*$p/100)") -i <slug>.mp4 -frames:v 1 frame_$p.png
done
```

Read every frame as an image and check ALL of:

1. Component fully rendered — no blank/black frames, no half-loaded UI.
2. Frames DIFFER and match the planned beats. All-identical frames = interactions missed
   (wrong tab/coords) or rAF frozen (occlusion). Fix the cause, rerecord.
3. No dev overlays (Next.js badge bottom-left), no error toasts.
4. Duration 8–15s, 1600×900, h264, 60fps.

## 6. Upload

Covers live in the `uicapsule-assets` Vercel Blob store. Blob serves them with
`cache-control: max-age=2592000` (30 days), so **never overwrite a published key** — browsers
and the CDN edge keep the old video for up to a month. Every cover gets a dated key,
`<slug>/<slug>.<YYYYMMDD>.mp4`, and replacing one means a new date (add `-2` on a same-day
redo) plus a `meta.json` update.

Upload with `pnpm blob put` (`scripts/blob.ts`, token resolution in `scripts/blob-env.ts`) from the
repo root, never the `vercel` CLI: its blob commands stop at
an account login even with `--rw-token`, which hangs a headless session. The script uses
`@vercel/blob` with the token `blobToken` resolves for where it runs (step 1), refuses a key
that already exists, picks the content type from the extension, and waits until
`NEXT_PUBLIC_ASSETS_URL/<key>` serves 200 with that type. In the cloud it fails fast when
neither the session hook nor `.env` set the token; a refused upload names its cause there (the network secret) or locally
(the token). Don't work around a refused upload with another token.

```bash
pnpm blob put <scratch>/<slug>.mp4 --key <slug>/<slug>.$(date +%Y%m%d).mp4
# ✔ https://…public.blob.vercel-storage.com/<slug>/<slug>.<YYYYMMDD>.mp4 (cloud, 200 video/mp4)
```

`pnpm blob del <key> [<key>…]` deletes. Don't delete the old key yet: step 7's `og:video`
names it once production no longer needs it.

## 7. Wire up + confirm

Add to `content/<slug>/meta.json` (key before `tags`) — a bucket key, never a URL; the
app resolves the host and derives image/video from the extension:

```json
"cover": "<slug>/<slug>.<YYYYMMDD>.mp4",
```

Open `http://localhost:3000/`, wait 2.5s for the page to draw itself in, screenshot, and confirm the component's card is playing the
video (a blank card = bad URL or content-type). Delete scratch mp4/frames/batch files.

Then refresh the share metadata: `pnpm og:video --only covers` probes the new cover into
`apps/web/src/lib/content/cover-media.json` (the page's og:video size and its VideoObject)
and uploads its still to Blob beside the cover, as `<cover key>.jpg` (the page's OG card).
Commit cover-media.json with the meta.json change. Until it runs, the page simply has no og:video.
When a slug's recorded cover changed, it prints a `pnpm blob del` for the old cover and its
still, one command per slug: run a slug's once production serves its new key, never before, and
skip any slug that isn't in your deploy (another session's edit). It names only covers
cover-media.json recorded, and only on the run that drops them, so copy it then; an old key it
never recorded (step 7 skipped, a non-h264 cover) is yours to delete by hand.
