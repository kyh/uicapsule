/**
 * The fallback every component prompt ends with, for an agent without the uicapsule server.
 * Takes the site's origin instead of reading the site config, because preview frames build the
 * inspect prompt and never see the site's environment.
 */
export const mcpFallbackFor = (siteUrl: string) =>
  `If the uicapsule tools are not available, add the server first: Streamable HTTP at ${siteUrl}/mcp, no authentication. In Claude Code, run: claude mcp add --transport http uicapsule ${siteUrl}/mcp
Setup for other agents: ${siteUrl}/install/mcp`;

export const getComponentStep = (slug: string) =>
  `Call get_component on the uicapsule MCP server with slug "${slug}". It returns the component's source, npm dependencies and the shadcn command that installs it.`;

/** What the inspect bar in a preview frame picked, and each annotation with the element it lands on. */
export interface InspectPick {
  marks: { kind: "arrow" | "pen" | "text"; target: string | null; text: string }[];
  selection:
    | {
        height: number;
        kind: "element";
        label: string;
        selector: string;
        text: string;
        width: number;
      }
    | { height: number; kind: "area"; target: string | null; width: number }
    | { kind: "visible" };
}

const describePick = (selection: InspectPick["selection"]) => {
  if (selection.kind === "element") {
    const text = selection.text === "" ? "" : `, text ${JSON.stringify(selection.text)}`;
    const path = selection.selector === "" ? "" : ` (\`${selection.selector}\`)`;

    return `The element \`${selection.label}\`${path}, ${selection.width}×${selection.height}${text}`;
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
  const note = mark.kind === "text" ? `: ${JSON.stringify(mark.text)}` : "";

  return `- ${noun}${where}${note}`;
};

/**
 * Copied from the inspect bar on a component's page: the component to fetch, the part of its
 * preview that was picked and every annotation drawn on it, with the elements they land on.
 */
export const mcpInspectPrompt = ({
  name,
  pick,
  siteUrl,
  slug,
}: {
  name: string;
  pick: InspectPick;
  siteUrl: string;
  slug: string;
}) => {
  const marks = pick.marks.filter((mark) => mark.kind !== "text" || mark.text.trim() !== "");

  const notes =
    marks.length === 0
      ? ""
      : `\n\nWhat I marked on the preview:\n${marks.map(describeMark).join("\n")}`;

  return `I picked part of the ${name} component on UICapsule (${siteUrl}/ui/${slug}). Add it to this project, paying attention to what I picked.

${getComponentStep(slug)} Install it, then adapt it to this codebase's conventions.

What I picked in its preview:
- ${describePick(pick.selection)}${notes}

The labels and selectors come from the rendered preview, so match them in the source by tag, classes and text rather than the exact path.

${mcpFallbackFor(siteUrl)}`;
};
