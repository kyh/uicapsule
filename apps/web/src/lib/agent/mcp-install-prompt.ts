import type { ContentComponentSummary } from "#/lib/content/content-schema.ts";
import { upstreamGuide, upstreamOf } from "#/lib/content/upstream.ts";
import { siteConfig } from "#/lib/site-config.ts";

export const mcpServerUrl = `${siteConfig.url}/mcp`;

/** The install guide for the server, `mcpGuide`'s page. */
export const mcpInstallPath = "/install/mcp";

export const mcpClaudeCodeCommand = `claude mcp add --transport http uicapsule ${mcpServerUrl}`;

export const mcpConfigJson = JSON.stringify(
  { mcpServers: { uicapsule: { type: "http", url: mcpServerUrl } } },
  null,
  2,
);

/** Pasted into any coding agent, so it names the transport and a fallback config shape. */
export const mcpInstallPrompt = `Add the ${siteConfig.name} MCP server to your MCP configuration.

- Name: uicapsule
- Transport: Streamable HTTP
- URL: ${mcpServerUrl}
- No authentication required

In Claude Code, run: ${mcpClaudeCodeCommand}
Otherwise, add this to your MCP config file:
{ "mcpServers": { "uicapsule": { "type": "http", "url": "${mcpServerUrl}" } } }

It gives you an eye for design, in two ways: skills that help you make better UI decisions and turn out tasteful work (motion, accessibility, typography, color, layout, copy), listed through MCP's skills extension; and references to build from, found with two read-only tools, search_ui and get_ui_details. A reference can be a screenshot, a video or a full working component; signed in, you also reach the ones the user saved as their taste. Its account tools also publish the user's own components to their ${siteConfig.name} profile; the first call to one asks the user to sign in, and nothing else needs an account. Once it is installed, confirm search_ui and get_ui_details are available.`;

/**
 * The Prompt tab on a component's page: pasted into any coding agent, it installs the component
 * from the shadcn registry, points at its demo for usage, and puts it to work in the project. A
 * component whose source is its author's sends the agent to their registries instead.
 */
export const componentAgentPrompt = (component: ContentComponentSummary) => {
  const { name, slug } = component;
  const upstream = upstreamOf(component);

  if (upstream) {
    return `Add a control from ${name}, which I found on ${siteConfig.name}, to this project and put it to use.

${upstreamGuide(slug, upstream)}

1. Pick it: list the registries and choose the item that fits what I'm building (ask me if it isn't obvious).
2. Install it: the command prints how to load the file it wrote and the markup to use. Follow that.
3. Use it: render it where it fits in this app, wired to real data. Keep its timing and motion as they are.

Live demo: ${siteConfig.url}/ui/${slug}`;
  }

  const registryItem = `${siteConfig.url}/r/${slug}.json`;

  return `Add the ${name} component from ${siteConfig.name} to this project and put it to use.

1. Install it: npx shadcn@latest add ${registryItem}
   This writes its files to uicapsule/${slug}/ and installs its npm dependencies. It needs no components.json.
2. Learn it: uicapsule/${slug}/preview.tsx is its demo and shows the props and how to render it.
3. Use it: render it where it fits in this app (ask me if it isn't obvious), wired to real data. Adapt its props, content and colours to this codebase's conventions, but keep its timing, springs and gestures as they are.

It needs React 19 and Tailwind CSS v4. If it renders unstyled, add an @source line for uicapsule/${slug} to the stylesheet that imports Tailwind.

Live demo: ${siteConfig.url}/ui/${slug}
With the uicapsule MCP server (${mcpServerUrl}), get_ui_details with id "${slug}" returns its details and search_ui finds related components.`;
};
