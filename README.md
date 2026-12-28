# UICapsule

A curated collection of components that spark joy

## Install a component

```bash
npx shadcn@latest add @uicapsule/<slug>
```

Browse [www.uicapsule.com](https://www.uicapsule.com) for slugs. Design systems install the same
way: each one ships its tokens, foundations and components in one package
([browse them](https://www.uicapsule.com/?element=design-systems)).

## MCP

One server, three jobs for your agent:

- **Build better UI.** Skills for motion, gestures, accessibility, typography, color, layout,
  copy, interface review and React performance and composition, served over MCP's skills
  extension (`skills/list`).
- **Start from a component.** `search_ui` finds UICapsule components by what they do, and
  `get_ui_details` returns all of one's metadata, its shadcn install command and its source, or the command that
  pulls the source when it is large. In clients that render MCP Apps, search results
  open as a browsable gallery.
- **Build in your taste.** Signed in, the same `search_ui` and `get_ui_details` also reach your references: the
  components you saved and haven't built yet (from the extension, the site, or a pasted link).
  `get_ui_details` gives any agent their screenshots as images, your notes and tags, who made it,
  and for a picked element its computed styles, state rules and keyframes.

Signed in, it also runs your account: `get_ui_upload_urls` → `publish_ui`
puts your own component on your profile at `/u/<username>`, and `build_ui` turns references
you saved into components. The first account tool call asks you to sign
in; nothing else needs an account.

When the server itself is broken, `report_issue` files it as a public GitHub issue labelled `bug` and
`agent reported`.

Add it:

```bash
claude mcp add --transport http uicapsule https://www.uicapsule.com/mcp
```

Any client that speaks Streamable HTTP works with the same URL. In Claude, add the
[UICapsule plugin](https://claude.ai/plugins/id/plugin_01NToPeFEcPGRCfHkktMTgqP) from the
directory. In ChatGPT and Codex, add the
[UICapsule plugin](https://chatgpt.com/plugins/plugin_asdk_app_6b0bda13d2a88191af88b717a7207be7),
which bundles the same skills. Also listed in the
[MCP Registry](https://registry.modelcontextprotocol.io) as `com.uicapsule/components`.

## Browser extension

See an interaction you want built? [UICapsule for Chrome](https://chromewebstore.google.com/detail/uicapsule/gnmicdmjhhjjpfjmfliegaeondebgick)
saves it from any page with a screenshot, the element and a link back. Signed in, it lands in your
references for your agent or ours to build; signed out, it's filed as a public request.

## Develop

See [AGENTS.md](AGENTS.md).
