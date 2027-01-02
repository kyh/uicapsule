---
name: release
description: 'Ship uicapsule to any of its release channels, picked per run: the Chrome Web Store extension, the OpenAI plugin zip (ChatGPT/Codex directory), the Claude directory connector, and the MCP Registry entry. Detects which channels changed since their last release and asks which to ship. Use when the user wants to release, publish, resubmit or ship a new version. Args optional: targets and bump, e.g. "release extension", "release openai minor", "release claude", "release all".'
allowed-tools: Bash(*), Read, Edit, Write, AskUserQuestion
---

# Release

Ship one or more release channels. Each has its own version, change paths and tag, so they release independently. The web app itself is not a target: Vercel deploys every push to main.

## Targets

| Target      | What ships                                   | Version lives in                           | Change paths                                                               | Tag prefix                |
| ----------- | -------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------- | ------------------------- |
| `extension` | Chrome Web Store zip (manual upload)         | `apps/extension/package.json`              | `apps/extension`, `packages/inspector`, `packages/ui`, `packages/contract` | `extension@`              |
| `openai`    | ChatGPT/Codex plugin directory zip (manual)  | `apps/openai-plugin/plugin.json` `version` | `apps/openai-plugin`, `skills`                                             | `openai-plugin@`          |
| `claude`    | Claude directory connector listing (manual)  | none: `/mcp` deploys with every push       | `apps/web/src/app/mcp`, `apps/web/src/lib/agent`, `skills`                 | `claude-connector@<date>` |
| `registry`  | MCP Registry entry (`mcp-publisher publish`) | `server.json` `version`                    | `server.json`                                                              | `mcp-registry@`           |

Aliases: `directories` = openai + claude; `all` = every target.

- Current branch: !`git rev-parse --abbrev-ref HEAD`
- Working tree: !`git status --short`

## Choosing what ships

1. Parse targets, bump (`patch` default) and `--force` from the message.
2. For every target, find its last tag and its changes:
   ```
   LAST=$(git tag --list '<tag-prefix>*' --sort=-v:refname | head -1)
   git log --oneline ${LAST:+$LAST..}HEAD -- <change-paths>
   ```
   No tag yet: use the commit that last changed the version field as the baseline (`git log -1 --format=%h -G'"version"' -- <version file>`).
3. If the user named targets, release those (drop unchanged ones unless `--force`, with a note). If they named none, ask with `AskUserQuestion` (multiSelect): one option per changed target with its commit count. Never guess.
4. `pnpm verify` on a clean tree first. A red gate stops the release.
5. Every target ends with the person uploading or submitting. Do everything automatable first, then hand over one checklist.

## Sign-in in the real hosts

Before handing over `openai` or `claude`, once the commit being released is live on www.uicapsule.com. CI's `smoke` proves the server's half of the sign-in; only the hosts show theirs. Every prompt here only reads. The person signs in and approves consent, never the agent. If the browser is unavailable, hand them these steps.

1. **ChatGPT** (`openai`): on chatgpt.com/plugins open the app "UICapsule OAuth test". If it is missing, ask the person, then Add → Add custom MCP server: that name, `https://www.uicapsule.com/mcp`, authentication "OAuth or no authentication" (what `apps/openai-plugin/mcp.json` declares), client registration CIMD. If it is already signed in, ask the person to disconnect it, or the sign-in goes untested. In its Settings, refresh the tools, then Try in chat.
2. **Claude** (`claude`): a new claude.ai chat with the UICapsule connector on, disconnected first in the same way. A chat or Claude Code session opened before a tool rename keeps the old names, so never test in one.
3. In each, send these in order. Anything else stops the release.

   | Prompt                                                                        | Pass                                                                     |
   | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
   | Call search_ui with query "dial" and limit 2. Report signedIn.                | The gallery renders, `signedIn: false`                                   |
   | Call search_ui with mineOnly true and limit 2. Report signedIn and the total. | A Connect or Reconnect card that opens UICapsule's login or consent page |
   | The same again, after the person signs in (ChatGPT continues by itself)       | `signedIn: true`; a total of 0 is fine                                   |

A Connect button that does nothing means the app is registered without OAuth: check its authentication setting before the server.

## `extension`: Chrome Web Store

Item ID `gnmicdmjhhjjpfjmfliegaeondebgick`. `apps/extension/store/listing.md` holds every dashboard field and the pre-submit checklist; it is the source of truth, keep it current.

1. **Live version.** `curl -sL https://chromewebstore.google.com/detail/gnmicdmjhhjjpfjmfliegaeondebgick | grep -oE '>[0-9]+\.[0-9]+\.[0-9]+<' | head -1`. The new version must be above it. If `package.json` is already above the live one and that version was never uploaded, keep it; otherwise bump (minor for new capability or permission, patch for fixes).
2. **Permissions diff.** Compare the manifest `wxt.config.ts` builds in store mode against the last tag's (`git diff <LAST> -- apps/extension/wxt.config.ts`). A new permission or host means the Privacy practices tab needs a new justification and review takes longer: say so.
3. **Production prerequisites.** Read listing.md's "Before you submit". Anything that needs production (env vars on Vercel, `pnpm db:push-remote`, live /privacy copy) is the person's: agents are denied `db:push-remote`. Check what you can without credentials: `curl -s -o /dev/null -w '%{http_code}' -X POST https://www.uicapsule.com/api/orpc/user/me -H 'Origin: chrome-extension://gnmicdmjhhjjpfjmfliegaeondebgick'` answers anything but 403 when `EXTENSION_ORIGINS` has the store ID; grep https://www.uicapsule.com/privacy for what the release adds.
4. **Build.** `pnpm -F @repo/extension zip` → `apps/extension/.output/repoextension-<version>-chrome.zip`. `unzip -p <zip> manifest.json` must have no `key` and no `localhost` host permission, and `unzip -p <zip> background.js | grep -c www.uicapsule.com` must not be 0: a bundle without it defaults to localhost.
5. **Listing.** Update listing.md: version numbers, the checklist, privacy answers, and the description if behaviour changed. Screenshots go stale when the UI they show changed since the last tag: list which ones and say they need a re-shoot (driving it headlessly is in `apps/extension/AGENTS.md`).
6. Commit (`release: extension@<version>`), tag `extension@<version>`.
7. Hand off (the person's: Chrome refuses extension automation on Web Store pages, so no browser agent can do it): Chrome Web Store dashboard → UICapsule → Package → upload the zip; paste any changed listing/privacy fields; Submit for review.

## `openai`: ChatGPT / Codex plugin directory

The directory takes a zip of `apps/openai-plugin/` (manifest + assets) with every served skill in `skills/`. Only metadata, assets, skills, the MCP URL or its auth need one ([docs](https://developers.openai.com/plugins/deploy/submission)). A change to the tools alone needs no zip: OpenAI scans `/mcp` daily, and **MCP → Rescan** on the plugin's page does it at once. Until a scan passes, ChatGPT calls tools with the old inputs, so ask the person to rescan after deploying a change that refuses them.

1. Bump `version` in `apps/openai-plugin/plugin.json` (minor for added or removed skills, patch otherwise). The directory refuses a version it already has. The floor is the dashboard's published version (platform.openai.com → Plugins), not the local file: it has run ahead of the repo before.
2. Rewrite `extensions["com.openai"].publication.release_notes` from the changes since the last `openai-plugin@` tag: one or two plain sentences.
3. Every `review.test_cases[].tools_triggered` must still be a live tool name in `apps/web/src/app/mcp/`. A renamed tool fails review. MCP review takes exactly five positive and three negative cases; run each against the live server.
4. `pnpm build:openai-plugin` → `uicapsule-<version>.zip` at the repo root (gitignored). `unzip -l` shows `plugin.json` and `NOTICES.md` (the skills' licenses) at the root, `skills/*/SKILL.md`, and only Markdown, text, JSON, YAML, raster images and the scripts and HTML a skill runs (`extract-taste`).
5. Commit (`release: openai-plugin@<version>`), tag `openai-plugin@<version>`.
6. Hand off, after "Sign-in in the real hosts": platform.openai.com → Plugins → UICapsule → **Upload new version** (or **Create draft from ZIP**), then wait for the draft's checks and confirm the MCPs tab shows mixed authentication. A version in review blocks a new draft: it has to be decided or cancelled first (**Cancel review**, the person's call). **Submit for review** asks for six statements (terms, law, no money transfers, content rights, under-18 suitable, not aimed at under-13s) and an optional reviewer note: say what changed, which tools need sign-in, and that a reviewer login is available. The account tools need a login: set `REVIEWER_EMAIL`/`REVIEWER_CODE` on Vercel production (an unguessable address, six digits), redeploy, and give both to the reviewer; unset them once review closes. Domain verification is `/.well-known/openai-apps-challenge` (`OPENAI_APPS_CHALLENGE` on Vercel).
7. An approved version sits at **Ready to publish** until someone clicks **Publish <version>** and confirms; until then the previous version stays live. Publishing is public: confirm with the person first.

## `claude`: Claude directory connector

uicapsule is listed as an MCP connector (`https://www.uicapsule.com/mcp`). It ships with every deploy, so tool changes need no resubmission ([docs](https://claude.com/docs/connectors/building/after-publishing)). What does is the listing's own text: tagline, description, categories, links, icon and the tool names it shows. Those are a listing edit, which a reviewer approves while the current listing stays up.

1. Generate the tools list from the live server into the session scratchpad. Never write or edit it by hand: the directory reads the same hints.
   ```sh
   curl -sf https://www.uicapsule.com/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' \
     | sed -n 's/^data: //; /^{/p' \
     | jq -er '.result.tools | sort_by(.name)
         | def named(f): map(select(.annotations | f) | .name) | join(", ");
         "Tools (\(length))",
         "Read-only: \(named(.readOnlyHint))",
         "Write: \(named((.readOnlyHint or .destructiveHint) | not))",
         "Destructive: \(named(.destructiveHint))",
         "Open-world: \(named(.openWorldHint))"' > <scratchpad>/claude-tools.txt
   ```
   An empty file or a jq error stops the release. A wrong hint is fixed in `apps/web/src/app/mcp`, deployed, then generated again.
2. Diff it against the last `claude-connector@` tag's annotation: `git for-each-ref --format='%(contents)' refs/tags/<tag> | git diff --no-index --word-diff - <scratchpad>/claude-tools.txt`. Every tool added, removed, renamed or moved between lines goes in the changes the reviewer reads. An annotation in the per-line layout (`<tool> W DESTR`) is compared tool by tool instead.
3. Draft the form fields into the session scratchpad, never the repo: description, tools changed, `claude-tools.txt` verbatim, auth, and the reviewer login (`REVIEWER_EMAIL`/`REVIEWER_CODE`, set on Vercel production for the review).
4. Tag `claude-connector@<YYYY-MM-DD>` annotated with that file (`git tag -a <tag> -F <scratchpad>/claude-tools.txt`).
5. Hand off, after "Sign-in in the real hosts": claude.ai/directory/manage → UICapsule → edit the changed fields → save → submit the edits for review. Agents can't open claude.ai pages, so this is the person's.

## `registry`: MCP Registry

Only when `server.json` metadata (title, description, icons, remotes) changed.

1. Bump `version` in `server.json`.
2. `mcp-publisher publish`. On 401: `mcp-publisher login dns --domain uicapsule.com --private-key "$(openssl pkey -in ~/.config/uicapsule/mcp-registry-ed25519.pem -outform DER | tail -c 32 | xxd -p -c 64)"`, then publish again.
3. Commit (`release: mcp-registry@<version>`), tag `mcp-registry@<version>`.

## Commit, tag, push

One commit for every version bump in the run (`release: extension@0.3.0, openai-plugin@1.2.0`), one annotated tag per target. Push with `git push --follow-tags origin <branch>`. Tags mark what was packed for submission; a store rejection is fixed with a new version, never a moved tag.

## Report

```
Built:     repoextension-0.3.0-chrome.zip (tag extension@0.3.0) — upload pending
Built:     uicapsule-1.2.0.zip (tag openai-plugin@1.2.0) — upload pending
Drafted:   Claude connector form → <scratchpad path> — submit pending
Skipped:   registry (server.json unchanged)
Commit:    <sha> pushed to origin/<branch>
You do:    1. … 2. …
```

If anything failed, lead with it and the state it left (built? committed? tagged? pushed?).
