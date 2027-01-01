---
name: practices-development
description: How this repo expects work to be done and proved (which tooling lives with the developer, which lives in the repo, and what counts as proof a change works). Use before verifying a change end to end, writing a PR's evidence, or adding agent tooling to the repo.
---

# Development practices

How this repo does it, and where each choice is documented. This file is a pointer: install steps, flags and usage live at the linked source, which stays current. Read them there; don't copy them here.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row points at the file the choice rests on.

## The repo's tooling and the developer's

| Practice | Where | Upstream |
| --- | --- | --- |
| The repo commits only what every contributor needs, or what it ships: the `practices-*` skills, its own build and release skills, and the skills `/mcp` and the plugin zip serve (`skills/`, the third-party ones pinned by `skills-lock.json`). Workflow skills and the browser agent are each developer's choice: install them at user level, never into `.agents/skills/` or `skills/`. | `.agents/skills/`, `skills/`, `.claude/skills/` | [skills CLI](https://github.com/vercel-labs/skills) |
| Recommended: Matt Pocock's engineering skills, for planning, TDD, debugging and review. Install per its README, at user level. | user level | [mattpocock/skills](https://github.com/mattpocock/skills) |
| A browser agent for exploring the running app by hand: agent-browser by default, any works. Install and drive it per its own docs. The skills that record covers need agent-browser itself. Exploring finds a problem; a `pnpm e2e` flow tests the fix. | user level, `.claude/skills/cover-video` | [agent-browser](https://github.com/vercel-labs/agent-browser) |

## What counts as proof

There are three kinds of test, the same in every kyh repo:

- **Unit** (`pnpm test`, part of `pnpm verify`): plain `node --test` on the code itself, with no app running. CI runs it.
- **Smoke** (`pnpm smoke`): a plain Node script that calls the running app over HTTP, with no browser. CI runs it.
- **End-to-end** (`pnpm e2e`): Playwright drives the running app in a browser and saves screenshots. It is run by hand, never in CI.

Each answers a different question; a PR passes the ones its change reaches.

| Practice | Where | Upstream |
| --- | --- | --- |
| `pnpm verify` passes before every push: the static gate CI's `ci` job runs, plus the build. | `package.json` `verify`, `.github/workflows/ci.yml` | [Turborepo: running tasks](https://turborepo.dev/docs/crafting-your-repository/running-tasks) |
| `pnpm smoke`, `pnpm check:agent-endpoints` and `pnpm smoke:mcp` pass against a running server: the runtime gates of CI's `smoke` job, over HTTP with no browser. | `scripts/{smoke,check-agent-endpoints,mcp-conformance}.ts`, `.github/workflows/ci.yml` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html) |
| A change a user can see is tested end to end with `pnpm e2e <flow>`, and the PR cites `.evidence/<flow>/`. No flow covers it: add one. It runs locally, not in CI. | `scripts/e2e/` | [Playwright Library](https://playwright.dev/docs/library) |
| The extension is tested by a flow too: its `surface` loads the development build unpacked in Chromium, from a copy whose manifest grants every site, since headless Chromium cannot grant `activeTab`. | `scripts/e2e/surfaces.ts` | [Playwright: Chrome extensions](https://playwright.dev/docs/chrome-extensions) |
