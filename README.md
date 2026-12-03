# UICapsule

A curated collection of components that spark joy

## Install a component

```bash
npx shadcn@latest add @uicapsule/<slug>
```

Browse [www.uicapsule.com](https://www.uicapsule.com) for slugs.

## MCP

One server, two jobs for your agent:

- **Build better UI.** Skills for motion, gestures, accessibility, typography, color, layout,
  copy and interface review, served over MCP's skills extension (`skills/list`).
- **Start from a component.** `search_components` and `get_component` find UICapsule components
  by what they do and return their source and shadcn install command. In clients that render MCP
  Apps, search results open as a browsable gallery.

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
