import type { InspectPick } from "@/lib/preview-protocol";
import { siteConfig } from "@/lib/site-config";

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

It does two things: skills that help you build better UI (motion, accessibility, typography, color, layout, copy), listed through MCP's skills extension, and two read-only tools, search_components and get_component, that serve ${siteConfig.name} components as templates. Once it is installed, confirm both tools are available.`;

const mcpFallback = `If the uicapsule tools are not available, add the server first: Streamable HTTP at ${mcpServerUrl}, no authentication. In Claude Code, run: ${mcpClaudeCodeCommand}
Setup for other agents: ${siteConfig.url}${mcpInstallPath}`;

const getComponentStep = (slug: string) =>
  `Call get_component on the uicapsule MCP server with slug "${slug}". It returns the component's source, npm dependencies and the shadcn command that installs it.`;

/** Pasted into a coding agent from a component's page, so it carries its own fallback for an agent without the server. */
export const mcpComponentPrompt = (
  slug: string,
) => `Add the ${slug} component from ${siteConfig.name} to this project.

${getComponentStep(slug)} Install it, then adapt it to this codebase's conventions. To find related components, use search_components.

${mcpFallback}`;

const describePick = (selection: InspectPick["selection"]) => {
  if (selection.kind === "element") {
    const text = selection.text === "" ? "" : `, text "${selection.text}"`;

    return `The element \`${selection.label}\` (\`${selection.selector}\`), ${selection.width}×${selection.height}${text}`;
  }

  if (selection.kind === "area") {
    const around = selection.target === null ? "" : ` around \`${selection.target}\``;

    return `A ${selection.width}×${selection.height} area${around}`;
  }

  return "The whole preview";
};

const MARKS = {
  arrow: ["An arrow", " pointing at"],
  pen: ["A pen mark", " over"],
  text: ["A note", " on"],
} as const;

const describeMark = (mark: InspectPick["marks"][number]) => {
  const [noun, preposition] = MARKS[mark.kind];
  const where = mark.target === null ? "" : `${preposition} \`${mark.target}\``;
  const note = mark.kind === "text" ? `: "${mark.text}"` : "";

  return `- ${noun}${where}${note}`;
};

/**
 * Copied from the inspect bar on a component's page: the component to fetch, the part of its
 * preview that was picked and every annotation drawn on it, with the elements they land on.
 */
export const mcpInspectPrompt = ({
  name,
  pick,
  slug,
}: {
  name: string;
  pick: InspectPick;
  slug: string;
}) => {
  const marks = pick.marks.filter((mark) => mark.kind !== "text" || mark.text.trim() !== "");

  const notes =
    marks.length === 0
      ? ""
      : `\n\nWhat I marked on the preview:\n${marks.map(describeMark).join("\n")}`;

  return `I picked part of the ${name} component on ${siteConfig.name} (${siteConfig.url}/ui/${slug}). Add it to this project, paying attention to what I picked.

${getComponentStep(slug)} Install it, then adapt it to this codebase's conventions.

What I picked in its preview:
- ${describePick(pick.selection)}${notes}

The labels and selectors come from the rendered preview, so match them in the source by tag, classes and text rather than the exact path.

${mcpFallback}`;
};
