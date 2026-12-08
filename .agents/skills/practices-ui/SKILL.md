---
name: practices-ui
description: How this repo does UI and the public docs each convention follows (Tailwind, shadcn, motion and component state). Use before adding or changing shared components, components.json or the global styles in packages/ui, so the change follows the current upstream guide.
---

# UI practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

| Practice | Where | Upstream |
| --- | --- | --- |
| Components live in one shared package in the shadcn monorepo layout, added with the shadcn CLI. Each workspace has a `components.json` with the same `style`, `iconLibrary` and `baseColor`; the app's routes primitives to `@repo/ui`. | `packages/ui/components.json`, `apps/web/components.json` | [shadcn: monorepo](https://ui.shadcn.com/docs/monorepo) |
| `components.json` aliases are import paths that resolve. Components import `cn` from the `cn` package; `lib/utils.ts` re-exports it, and `aliases.utils` points there. Inside a workspace the aliases are its `package.json` `imports` (`#/components`, `#/lib`, …; no tsconfig `paths`), so generated imports keep the file extension; `apps/web`'s `ui` and `utils` point at `@repo/ui`'s `exports`. | `packages/ui/components.json`, `apps/web/components.json`, `packages/ui/src/lib/utils.ts` | [shadcn: manual installation](https://ui.shadcn.com/docs/installation/manual), [shadcn: package imports](https://ui.shadcn.com/docs/package-imports) |
| Gallery components (`content/*`) take the shadcn Base UI shape: root `className` + native props merged with `cn()`, `data-slot` on every part, `cva` for variants, Base UI primitives composed with `render`. Design systems are exempt. | `content/AGENTS.md`, `scripts/content-scaffold.ts` | [shadcn: Tailwind v4](https://ui.shadcn.com/docs/tailwind-v4), [shadcn: Base UI button](https://ui.shadcn.com/docs/components/base/button), [Base UI: composition](https://base-ui.com/react/handbook/composition) |
| The product's colors are semantic variables in `palette.css`, set after `theme.css`. `theme.css` keeps the palette gallery previews and their recorded covers compile with, so recoloring the site never touches a component. `palette.css` sets a token in both `:root` and `.dark`: its `:root` otherwise beats `theme.css`'s `.dark`. Everything is a neutral grey, `primary` included (near-black, white in dark), so hover never relies on a hue. Every grey fill is the one `muted` grey (`secondary` and `accent` point at it), never a `/NN` tint of it. A hover that sits on a fill uses `foreground` at 8% or 12% instead. Popups, dialogs, drawers and toasts take `shadow-popup` with no border or ring, and `outline-hidden` keeps their edge in forced-colors mode. | `packages/ui/src/styles/palette.css` | [shadcn: theming](https://ui.shadcn.com/docs/theming) |
| An icon beside a button's label carries `data-icon="inline-start"` or `"inline-end"`, which trims the padding on that side. | `packages/ui/src/components/button.tsx` | [shadcn: Base UI button](https://ui.shadcn.com/docs/components/base/button) |
| Dark mode is class-driven through `@custom-variant dark`. | `packages/ui/src/styles/theme.css` | [Tailwind: dark mode](https://tailwindcss.com/docs/dark-mode) |
| State that moves through modes (a drag versus a text edit, the inspect bar's tool and selection, a code being checked) is one `useReducer` over a discriminated union, so contradictory flags can't exist. The reducer is pure, in a `.ts` beside the component (`*-state.ts`), with a `node:test` file that pins its transitions. Flags that change independently stay `useState`; a server call uses react-query's `useMutation` or `useQuery`, whose status is already that machine. | `packages/inspector/src/capture-state.ts`, `apps/web/src/app/(main)/(content)/_components/workspace-state.ts` | [React: extracting state logic into a reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer), [React: avoid contradictions in state](https://react.dev/learn/choosing-the-state-structure#avoid-contradictions-in-state), [TanStack Query: mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations) |
| Reduced motion is honoured by one global `prefers-reduced-motion` rule that collapses durations, so end events still fire. | `packages/ui/src/styles/theme.css` | [MDN: prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) |

## Known gap

The dark variant's selector is `(&:is(.dark *))`. Tailwind's page gives `(&:where(.dark, .dark *))`, which matches the `.dark` element itself and adds no specificity. The preview bundles compile from the same file, so the swap needs a visual pass over the gallery first.
