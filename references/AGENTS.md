# references

`references/*` is the product: one workspace package per component, read off the filesystem by `apps/web` and shipped verbatim through the shadcn registry. Root `AGENTS.md` holds everything shared; this file is what only matters here.

## Rules

- A package imports nothing from `apps/web` or `packages/*`. The registry serves its source as written, with `registryDependencies: []`, so a `@repo/*` import ships an item no `shadcn add` consumer can resolve. Public dependencies and package-local helpers only, styles included: gallery theme variables and base CSS are absent from a clean consumer.
- Scaffold with `pnpm new:reference <slug>`; `pnpm check:references` fails on any `references/<slug>` that is not loadable. Finish a component or remove its directory.
- Lint applies here as everywhere (no prose comments, no annotated return types, no type assertions), so shipped source carries none of it. Relative imports stay extensionless: a consumer's bundler resolves them.
- Components follow the shadcn Base UI shape, since `shadcn add` drops them beside a consumer's own `components/ui`. The exported root takes `className` and its element's native props (`Omit<ComponentProps<"div">, keyof OwnProps>`), merges classes with `cn()` from the `cn` package, spreads `...props`, and carries `data-slot="<component-name>"`; exported sub-parts get their own `data-slot`. Internal refs and handlers the motion depends on are set after the spread, so a consumer can't break them. Class variants go through `cva`, interactive primitives are Base UI with `render` (never Radix or `asChild`), state attributes follow Base UI (`data-open`, `data-popup-open`, not `data-state="open"`), and exports are named. Design systems are exempt: they are plain scoped CSS by design. [shadcn: Tailwind v4 and data-slot](https://ui.shadcn.com/docs/tailwind-v4), [shadcn: Base UI button](https://ui.shadcn.com/docs/components/base/button), [Base UI: composition](https://base-ui.com/react/handbook/composition).
- The `new-reference`, `cover-video` and `build-references` skills own the lifecycles.

## Contracts a package meets

- **Preview controls.** A `preview.tsx` may export `controls` beside its default `Preview`: an
  `as const` literal mapping prop name → descriptor (`number` with `min`/`max`/`step?`,
  `boolean`, `select` with `options` of strings or `{ value, label }`, `color` as hex, `text`
  with `placeholder?`). Editable controls have `default`, `label?` and `group?`.
  - `image` accepts an empty string or an HTTPS or root-relative default URL. Optional
    `options` use the same labels as selects. Choosing a local file sends a data URL to the
    preview. Clearing the selection sends an empty string.
  - `pad` takes `{ x, y }` coordinates from −1 to 1 with positive Y pointing up.
    `spring` takes either `{ visualDuration, bounce }` or `{ stiffness, damping, mass }`.
    `easing` takes `{ duration, ease: [x1, y1, x2, y2] }` with durations in seconds. Both motion
    editors can switch between all three shapes, so handle each in the preview.
  - `action` starts at `default: 0`. Each press increments the prop. Use it as a React key
    to replay a demo. Reset preserves the counter. Use a slash in a group name to nest
    folders, e.g. `Button/Position`. Each folder and its children stay contiguous.
  - `anchor` takes a CSS position such as `"top left"` or `"center"`. Limit the nine cells with
    `options` for a side or corner picker. `angle` takes degrees from 0 through 360.
  - `seed` and `stepper` take integer bounds (`min`, `max`). A stepper accepts an integer `step`.
    `range` takes an ordered pair, `vector` takes two to four coordinates. Both use shared
    `min`, `max` and optional `step`. Set `linked` to show a vector's link toggle and `labels`
    for custom axis names.
  - `gradient` takes a linear, radial (circle), or conic CSS gradient with two to eight ordered hex
    stops including optional alpha, e.g. `linear-gradient(90deg, #000000 0%, #ffffff 100%)`. Use it as a background.
  - `path` takes an SVG move followed by cubic segments on a 0–100 integer grid, e.g.
    `M 5 10 C 30 20 60 70 95 90`. `progress` takes a fraction from 0 to 1, a `duration` in
    seconds and optional `loop`. A read-only `monitor` names a numeric control as `source`
    and has no default or corresponding preview prop.

  A preview with more than eight controls sorts them into a few named groups (the panel renders a collapsible header
  per group); groups are all-or-none and each is declared as one contiguous run. `Preview` then receives one prop
  per editable key, typed by hand since a component can't import `@repo/*` or the app. Each prop is optional
  and defaults to `controls.<key>.default` (`({ hue = controls.hue.default }: Partial<PreviewProps>)`),
  because `preview.tsx` ships in the registry item and zip where nothing injects values.
  `typecheck:references` holds it to `ControlValues<typeof controls>` and to rendering with no
  props, each select default to its options and each color default to `#…`
  (`apps/web/src/lib/preview-controls.ts`); `build:previews` loads every `controls` export through Vite's SSR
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

- **Design systems** (element tag `design-systems`) are the one templated kind:
  `pnpm new:reference <slug> --design-system` copies `scripts/templates/design-system/` (a
  starter showcase + component set, scoped to `.ds-<slug>`). Each entry then owns its whole
  page, modeled on design.how/systems: header, "In use" demo product screens, foundations
  shown the system's own way (tokens with contrast, type, radius, elevation, live motion,
  anti-slop rules), and components grouped by category with domain-specific ones. Keep that
  section order so entries compare side by side; everything else, chrome included, is the
  system's. Template edits reach only systems scaffolded afterwards. Like `pages`, the gallery card shows a badge
  (`elementBadge` in `packages/contract/src/reference/shared-tags.ts`) instead of an index number. Its cover is a 12–15s trailer
  of the real page, not a scroll, with no overlay text and a camera grammar and re-skin no other
  system's trailer uses: `cover-video` skill, `trailer/shots/<slug>.js`.
- `meta.json` carries provenance: `addedAt` (required, stamped by `new:reference`, drives
  gallery order newest-first; a day with more than six leads with its `featured` ones and spreads
  the rest through older work, `mixBatches` in `lib/references/gallery.ts`), `inspiredBy` (where the idea came from), `requestedBy`
  (who asked for it). Keep `inspiredBy` and `requestedBy` honest — they render on the detail page.
- `upstream` in `meta.json` marks a component that only showcases someone else's library (Kai:
  "everything goes through us and we're just a proxy"). `registries` maps a short name to the author's
  shadcn registry (a GitHub `owner/repo`, an `@namespace`, or an https URL with `{name}`), `item` is the
  example to install as `<registry>/<item>`, and `url` is the author's gallery. People run our command,
  `npx shadcn@latest add @uicapsule/<slug>/<registry>/<item>`, and get the author's files from our backup; our showcase
  source is never handed out, React ports of the author's controls included. This is the one list of the
  registries: a showcase that needs them imports its `meta.json`. Use it when the author publishes a registry; port
  and credit with `inspiredBy` when they don't.
- **We serve other people's code from our backup, never from their repository** (Kai: "our app should
  reference our backup, not their Git repo directly"). Naming a GitHub repository in a `meta.json`,
  under `upstream.registries` or `builtOn`, is all the config: `.github/workflows/upstream-backup.yml`
  runs `pnpm upstream:backup` when a `meta.json` changes on `main` and every 5 days, and overwrites the
  one copy in Blob, `upstream/<owner>/<repo>/`. Which of the two fields names it is the setting: `upstream` serves
  the author's files raw, `builtOn` has the backup build them. Each new version is checked first: what a showcase serves
  has to parse, and a component built on it has to typecheck, bundle and work in a browser. One that fails is not copied,
  the old copy keeps serving, and the run fails. A file the author dropped stays there, a repository
  that is gone keeps its copy, and one with no license file is not copied. Nothing is pinned.
  - **A showcase** (`upstream`) loads the author's files from our copy in the browser, as
    `finkelman-control.tsx` does, so a refresh shows at once. A component can't import another's code,
    so a new one carries its own few lines.
  - **A component built on someone's source** (`builtOn`: the `repository`, and the `roots` under its
    `src/` to look files up in) keeps only our layer here. `pnpm upstream:sync`, which `pnpm install` runs, writes the
    files our code imports, and whatever those import, into `references/<slug>/<repo>/`, with shadcn's icons and theme colors resolved
    (`scripts/upstream-source.ts`). That folder is ignored by git: add it to `.gitignore`, and never edit it.
    A change to their code goes in `references/<slug>/<repo>.patch`, a `git diff` from their repository
    root; keep it to the few lines our layer hooks into. Run the sync again after changing the patch or
    an import. For a new repository, run `pnpm upstream:backup` on the branch first: the pull request's build needs the copy. The registry item ships the files like any other.
    Every deploy builds the component from our newest copy. When the author changes something later, the backup builds
    it again and stores the bundle and the author's files under the site commit it built from
    (`.uicapsule-builds/<slug>/<commit>/`), and the deployment of that commit switches its demo, code and installs to them
    within minutes (`lib/references/stored-build.ts`). Any other deployment keeps what it shipped with.
    `pnpm check:built-on` is the browser check, run in CI and before a build is stored. Give a new component its steps in
    `scripts/built-on-checks.ts`; without any it only has to render without an error.
  - When an author's update breaks our layer, fix the layer on a branch, run `pnpm upstream:backup` from
    it, and merge straight after: until then `main` builds against the copy you just replaced.
  - Nobody reviews a refresh, so no script runs upstream code beside a secret. It is typechecked and bundled, and it
    only ever runs in the sandboxed preview and in the browser check, whose process gets no token and whose browser gets no network. Keep our modules free of top-level calls into it: the
    controls check loads the preview with that code left out.

## Curation Philosophy

A gallery component is a reference an agent looks at and builds from (root `AGENTS.md` → Why
UICapsule exists), so its craft sets the bar for what that agent makes.

Applies to anything touching `references/` — new components, PR reviews, cover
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
