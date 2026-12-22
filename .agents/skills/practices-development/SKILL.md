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

| Practice                                                                                                                                                                                                                                       | Where                                              | Upstream                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| Workflow skills and the browser agent are each developer's choice: install them at user level, never into `.agents/skills/`. The repo commits what every contributor needs: the `practices-*` skills, its own build and release skills, its scripts and agent settings, and the skills it ships as product (`skills/`). | `.agents/skills/`, `.claude/skills/`, `skills/` | [skills CLI](https://github.com/vercel-labs/skills) |
| Recommended: Matt Pocock's engineering skills, for planning, TDD, debugging and review. Install per its README, at user level.                                                                                                                 | user level                                         | [mattpocock/skills](https://github.com/mattpocock/skills)     |
| Recommended: a browser agent for exploring the running app by hand, agent-browser by default; any works, but `cover-video` and the build skills record with agent-browser. Install and drive it per its own docs. Exploring finds a problem; a `pnpm prove` flow proves the fix. | user level | [agent-browser](https://github.com/vercel-labs/agent-browser) |

## What counts as proof

Each check answers a different question; a PR passes the ones its change reaches. What each one runs is in its script, not here.

| Practice                                                                                                                                                                                                           | Where                                                  | Upstream                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `pnpm verify` passes before every commit: the static CI gate, the build included.                                                                                                                                  | `package.json` `verify`, `.github/workflows/ci.yml`    | [Turborepo: running tasks](https://turborepo.com/docs/crafting-your-repository/running-tasks) |
| `pnpm smoke`, `pnpm check:agent-endpoints` and `pnpm smoke:mcp` pass against a running server: the runtime CI gates, over HTTP with no browser. | `scripts/smoke.ts`, `scripts/check-agent-endpoints.ts`, `scripts/mcp-conformance.ts`, `.github/workflows/ci.yml` | [Node.js: fetch](https://nodejs.org/api/globals.html#fetch) |
| A change a user can see is proved with `pnpm prove <flow>`, and the PR cites `.evidence/<flow>/`. No flow covers it: add one. It is evidence, not a gate, so CI does not run it. | `scripts/prove/` | [Playwright Library](https://playwright.dev/docs/library) |
| The extension's capture bar is proved by a flow whose `surface` loads the built extension in Chromium. Its toolbar icon, screenshots and saving need permissions a headless browser can't grant: drive those per `apps/extension/AGENTS.md`, or say in the PR that they went unchecked. | `scripts/prove/surfaces.ts`, `apps/extension/AGENTS.md` | [Playwright: Chrome extensions](https://playwright.dev/docs/chrome-extensions) |
