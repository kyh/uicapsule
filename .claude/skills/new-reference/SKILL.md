---
name: new-reference
description: >
  Full lifecycle for a new uicapsule gallery component: take an idea (or pitch ideas
  if none given), scaffold it, build the component, record a screen capture of it
  running locally, and open a PR with the recording embedded in the description. Use
  whenever the user pitches a component idea, says "build X and PR it", "add a
  <thing> component", describes a UI interaction/effect they want added to the
  gallery, or invokes /new-reference with no arguments at all. Not for editing
  existing gallery components (unless re-recording their PR preview) and not for
  gallery covers (use cover-video).
---

# New reference

Idea → branch → scaffold → build → verify → record → PR with embedded recording.
Use the session scratchpad for all intermediate files (raw mp4, gif, frames, batch json).

## 0. No idea given? Pitch, then ask

If invoked without a component idea, don't ask an open-ended "what do you want?" —
come up with strong candidates and let the user pick (AskUserQuestion, with an Other
escape hatch).

Judge every candidate against the **Curation Philosophy** in
`references/AGENTS.md` — outside-the-web imports, intersection-not-category, state readable
from motion alone.

Process: survey what already exists (`git ls-files references/ | cut -d/ -f2 | sort -u`
plus open PR titles via `gh pr list`) so pitches don't collide with shipped or
in-flight work; generate 6–8 collisions across DIFFERENT source domains; keep the
3–4 with the strongest motion story; present each as "name — one-line hook" with a
sentence on the interaction. After the pick, confirm the beats you'd record (step 2's
flattering loop) in one sentence and proceed.

## 1. Branch + scaffold

Preflight: `git status --short`. The PR must commit `pnpm-lock.yaml` — if it
already has uncommitted changes, stop and surface it to the user rather than
sweeping their WIP into the PR. Also check
`git rev-list --count origin/main..main` — unpushed main commits will show up in
the PR diff until main is pushed; mention it in the wrap-up if nonzero.

```bash
git checkout -b kyh/<slug> main
pnpm new:reference <slug> --description "<one-liner>"
```

Slug is kebab-case (`SLUG_RE` in `scripts/new-reference.ts` enforces it). The scaffold
creates `references/<slug>/{<slug>.tsx, preview.tsx, meta.json, package.json}` and runs
`pnpm install`. Nothing registers it in `apps/web/package.json`: the web app reads
`references/` from the filesystem and never depends on a component package by name.

**Design systems** scaffold with `--design-system` instead: the shared showcase and component
set from `scripts/templates/design-system/` (read its `README.md`). Build the system in
`tokens.css`, reshape `components/*` only where tokens can't carry it, keep every
component's props, and leave the showcase layout alone. Tags and `defaultSize` are prefilled.
Its settings (color mode, accent, density, radius, type scale, motion, featured screen) are
`controls` like any component's, never an in-page settings bar.
Curation still applies: the system's idea should come from outside the web (a cockpit, a
synth, a transit map), not "another neutral SaaS kit".

## 2. Build the component

- `references/<slug>/<slug>.tsx` — the component. `preview.tsx` — stages it fullscreen.
- Read 2–3 committed siblings first (`git ls-files references/ | cut -d/ -f2 | sort -u`
  — a `references/<x>/` dir holding only `node_modules` is leftover from another branch,
  not a real sibling) to absorb conventions: `"use client"`, Tailwind arbitrary
  classes, `motion` for animation (add to the package's own `package.json` deps,
  `pnpm install` after).
- Stage on a dark radial-gradient `<main class="flex h-dvh items-center justify-center">`
  like sibling previews — gallery cards and recordings assume it.
- The component must demo itself: either it auto-animates, or the preview runs an
  auto-tour. A recording of a static component is worthless, so design the "flattering
  loop" now, not at recording time. The loop runs on control defaults: the recording
  captures `/preview-frame/<slug>`, where no props panel exists.
- **Every component ships a `controls` export** from `preview.tsx`; the `/ui/<slug>` props
  panel renders it and streams values back. Expose every knob a user would reach for: the
  component's public props (colors, sizes, counts, durations, easing, copy, variants) and any
  demo harness. Never build an in-frame picker, mode switcher or settings bar: a "which
  state/variant/preset" selector, a sample-data toggle or a speed slider is a control. What
  stays in the frame is the component's own interaction (the toggle you click when the toggle
  is the component, a timer's start/stop, a drag), never a duplicate of a control.
- `Preview` receives one prop per key and maps them onto the component (config objects, grids
  of instances, the backdrop, `key={value}` to remount when a value only applies at mount).
  Type its props by hand and default each one to its control, because the registry and zip ship
  `preview.tsx` where nothing injects values; `pnpm typecheck:references <slug>` checks them
  against the controls. Ranges must stay safe and visible across their whole span: no value
  that hangs the component, overlaps it into nonsense, or does nothing on some devices.

  ```tsx
  export const controls = {
    hue: { default: 0, label: "Hue rotation", max: 360, min: 0, step: 1, type: "number" },
    background: { default: "#0a0a0a", type: "color" },
    quality: { default: "high", options: ["low", { label: "High", value: "high" }], type: "select" },
    grain: { default: false, type: "boolean" },
    caption: { default: "", placeholder: "Overlay text", type: "text" },
  } as const;

  interface PreviewProps {
    hue: number; background: string; quality: "low" | "high"; grain: boolean; caption: string;
  }

  const Preview = ({
    hue = controls.hue.default,
    background = controls.background.default,
    quality = controls.quality.default,
    grain = controls.grain.default,
    caption = controls.caption.default,
  }: Partial<PreviewProps>) => …;
  ```

  `number` needs `min <= default <= max`, a `select` default must be one of its option
  values (unique), `color` is `#rgb`/`#rrggbb`, unknown fields are errors, and `key`/`ref`
  can't be control names; `pnpm build:previews` rejects an invalid export, which would
  otherwise throw in the frame.

  More than eight controls? Give every one a `group` (`group: "Motion"`): 2–4 short names
  (Layout, Color, Motion, Copy, Demo…), each with at least two controls, declared as contiguous
  runs. The panel shows a collapsible header per group. Groups are all-or-none: one ungrouped
  control among grouped ones, or a group split by another, fails the build.

- `meta.json`: scaffold already filled `name`, `description`, `addedAt`; add `tags`,
  reusing the existing vocabulary. If the idea came from somewhere specific (a tweet,
  an app, a video), add `inspiredBy: [{ label, url }]` — provenance is part of the
  entry, not a nicety. `requestedBy: { name, url }` only when someone asked for it
  (see `../build-references/SKILL.md`). Tag vocabulary:
  `python3 -c "import json,glob,collections; print(collections.Counter(t for f in glob.glob('references/*/meta.json') for t in json.load(open(f)).get('tags',[])).most_common(30))"`

## 3. Verify locally

```bash
pnpm typecheck && pnpm lint
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/preview-frame/<slug>
```

Dev server not running → start `pnpm dev:web` in the background.

Previews are served by `//:dev:previews` (part of `pnpm dev:web`), a Vite dev server that
hot-reloads edits inside the frame: if the preview is blank, check that task is running. Previews run
sandboxed, so the component must not rely on `localStorage`, `sessionStorage` or cookies.

Screenshot `/preview-frame/<slug>` and actually look at it before recording. Then open
`/ui/<slug>` and move every control through its range (ends included): each must visibly
change the preview, and none may blank the frame or log an error.

## 4. Record

The staging recipe (viewport locks at `record start`; occlusion check) lives in
`../cover-video/SKILL.md` §2–3 — follow that recipe, with these differences:

- Viewport **1280×800** (PR gif, not gallery cover) — so the eval check must print
  `visible 1280x800`, not the `1600x900` the cover-video recipe shows.
- Open and stage `http://localhost:3000/preview-frame/<slug>`, then
  `record start <scratch>/<slug>.raw.mp4 --fps 60`. Always `--fps 60` — the GIF
  downsamples, but a 30fps source aliases drags and springs before the GIF ever sees
  them. Always `.mp4` — see the cover-video skill for why webm takes die early.
- 10–15s choreography as ONE `agent-browser batch` call: ~3s settle, then the beats
  you designed in step 2 (drags need intermediate `mouse move` steps with 80–120ms
  waits), then ~3s settle so the loop reads cleanly.
- The OS cursor is not captured — favor beats with visible feedback.

After `record stop`, verify the file: non-zero size AND duration ≥ 8s
(`ffprobe -v error -show_entries format=duration -of csv=p=0 <file>`). A 0-byte or
sub-second file is a known intermittent agent-browser failure — re-record, waiting
2s after `record stop` before checking.

## 5. Convert, frame-check, publish the GIF

```bash
.claude/skills/new-reference/scripts/publish-recording.sh <slug> <scratch>/<slug>.raw.mp4
```

Converts to an 800px 12fps GIF, uploads it to the `kyh/pr-preview-assets` orphan
branch via a temp worktree, verifies the raw URL serves `image/gif`, and prints the
embed URL. Before trusting it, verify **beat coverage, not just motion**: list the
beats you designed in step 2, extract a frame at each beat's expected timestamp
(`ffmpeg -ss <t> -i <slug>.gif -frames:v 1 f.png`), and Read them. Every beat —
especially the climax state (success morph, final reveal, whatever the component
builds to) — must have a frame proving it happened. "Frames differ" is not enough:
a hold released at 95% produces a lively gif that's missing the entire point. If a
beat is absent, fix the choreography (hold/wait durations need ~20% margin over the
component's nominal timings — batch step overhead eats into them) and re-record.
All-identical frames = frozen rAF (occlusion) or missed coords.

Why an orphan branch: GitHub has no API for comment/description file attachments, so
GIFs live on `kyh/pr-preview-assets` (no shared history with main — zero repo bloat)
and embed via `raw.githubusercontent.com`. Deleting that branch 404s every PR
recording, so don't prune it.

## 6. Commit, push, PR

```bash
git add references/<slug> pnpm-lock.yaml
git commit -m "feat: add <slug> — <tagline>"
git push -u origin kyh/<slug>
```

PR title matches the commit. Body template:

```markdown
<2–4 sentences: what the component is, the motion/interaction story, notable
construction details — written like the sibling PRs, dense and concrete.>

## Preview recording

![<slug>](https://raw.githubusercontent.com/kyh/uicapsule/kyh/pr-preview-assets/<slug>.gif)

_Recorded locally from [`/preview-frame/<slug>`](https://uicapsule-git-kyh-<slug>-kyh-io.vercel.app/preview-frame/<slug>)._

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

(The vercel link is the predictable preview URL — it goes live once the deploy
finishes; the gif renders immediately.)

## 7. Wrap up

- Delete scratch mp4/gif/frames/batch files.
- Report the PR URL and your take on the component.
- Offer, don't do: gallery cover via the `cover-video` skill (separate 1600×900 mp4
  pipeline + Blob upload), typically after the PR merges.
